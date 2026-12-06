/**
 * Transfers from a member's Daily ROI (payable returns) and Matching bonus
 * balances into either Compounding (active plan subscription) or Withdrawal.
 *
 * Minimum balance & transfer rule: an earnings bucket must reach at least
 * 20 USDT before any transfer is permitted.
 */
import crypto from 'node:crypto';
import type pg from 'pg';
import { many, maybeOne, one, withTransaction, type Db } from '../db-core';
import { parseBase, parseUnits } from '@/lib/money';
import { balanceByPurpose, ensureAccount, lockBalance, postEntry, transfer } from '../ledger/ledger';
import { getToken } from '../chains/registry';
import { getAccountStatus } from '../compliance/compliance';
import { notify, recordAudit, type Actor } from '../ops';
import { openSubscription, redeemSubscription } from './service';

export const MIN_EARNINGS_TRANSFER_USD = '20';
export const COMPOUNDING_DURATION_DAYS = [90, 180, 360, 700, 1000] as const;
export type CompoundingDurationDays = (typeof COMPOUNDING_DURATION_DAYS)[number];

export function normalizeCompoundingDuration(days?: number): CompoundingDurationDays {
  if (days === undefined) return 90;
  if ((COMPOUNDING_DURATION_DAYS as readonly number[]).includes(days)) {
    return days as CompoundingDurationDays;
  }
  throw new EarningsTransferError('Duration must be 90, 180, 360, 700, or 1000 days', 'invalid_duration');
}

export function compoundingUnlockDate(startedAt: Date, durationDays: number): Date {
  return new Date(startedAt.getTime() + durationDays * 86_400_000);
}

export type EarningsSource = 'daily_roi' | 'matching_bonus';
export type TransferDestination = 'compounding' | 'withdrawal';

export class EarningsTransferError extends Error {
  override name = 'EarningsTransferError';
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

export interface DiscreteItem {
  id: string;
  amount: bigint;
}

/**
 * Pure selector for whole discrete accrual/reward rows.
 * Enforces the 20 USDT minimum threshold on both the available bucket and
 * the requested transfer amount, then picks oldest-first items covering the request.
 */
export function selectDiscreteItemsForTransfer<T extends DiscreteItem>(
  items: readonly T[],
  minBase: bigint,
  requestedBase: bigint | null,
): { picked: T[]; total: bigint } {
  const available = items.reduce((s, x) => s + x.amount, 0n);
  if (available < minBase) {
    throw new EarningsTransferError('Minimum 20 USDT balance is required before transferring', 'below_minimum');
  }
  const target = requestedBase ?? available;
  if (target < minBase) {
    throw new EarningsTransferError('Minimum transfer amount is 20 USDT', 'below_minimum');
  }
  if (target > available) {
    throw new EarningsTransferError('Requested amount exceeds your transferable balance', 'insufficient_balance');
  }
  const picked: T[] = [];
  let total = 0n;
  for (const item of items) {
    picked.push(item);
    total += item.amount;
    if (total >= target) break;
  }
  return { picked, total };
}

/**
 * Group-mode withdrawable balance created by transferring Daily ROI or Matching
 * bonus to Withdrawal when the on-chain reserve/reward pool is unfunded.
 * On-platform funded transfers credit `user_cash` directly instead.
 */
export async function earningsWithdrawalBalance(db: Db, userId: string, tokenId: number): Promise<bigint> {
  const r = await one<{ bal: string }>(
    db,
    `select (
       coalesce((select sum((metadata->>'amountBase')::numeric(78,0)) from public.journal_entries
                  where event_type in ('roi_to_withdrawal', 'matching_to_withdrawal', 'compounding_to_withdrawal')
                    and source_type = 'user' and source_id = $1::text
                    and (metadata->>'tokenId')::int = $2), 0)
       - coalesce((select sum((metadata->>'amountBase')::numeric(78,0)) from public.journal_entries
                    where event_type = 'earnings_withdrawal_reserved'
                      and (metadata->>'userId') = $1::text
                      and (metadata->>'tokenId')::int = $2), 0)
       + coalesce((select sum((metadata->>'amountBase')::numeric(78,0)) from public.journal_entries
                    where event_type = 'earnings_withdrawal_released'
                      and (metadata->>'userId') = $1::text
                      and (metadata->>'tokenId')::int = $2), 0)
     )::text as bal`,
    [userId, tokenId],
  );
  const bal = parseBase(r.bal);
  return bal > 0n ? bal : 0n;
}

export interface EarningsTransferItem {
  entryId: string;
  postedAt: Date;
  eventType: string;
  description: string;
  amountBase: bigint;
  destination: string | null;
}

/** Recent earnings transfer & group-mode withdrawal reservation entries for history displays. */
export async function listEarningsTransfers(db: Db, userId: string, limit = 100): Promise<EarningsTransferItem[]> {
  const rows = await many<{
    id: string;
    posted_at: Date;
    event_type: string;
    description: string;
    amount_base: string | null;
    destination: string | null;
  }>(
    db,
    `select id, posted_at, event_type, description,
            (metadata->>'amountBase') as amount_base,
            (metadata->>'destination') as destination
       from public.journal_entries
      where event_type in ('roi_to_compounding', 'roi_to_withdrawal', 'matching_to_compounding', 'matching_to_withdrawal', 'compounding_to_withdrawal', 'earnings_withdrawal_reserved', 'earnings_withdrawal_released')
        and ((source_type = 'user' and source_id = $1::text) or metadata->>'userId' = $1::text)
      order by id desc
      limit $2`,
    [userId, limit],
  );
  return rows.map((r) => ({
    entryId: r.id,
    postedAt: r.posted_at,
    eventType: r.event_type,
    description: r.description,
    amountBase: parseBase(r.amount_base),
    destination: r.destination,
  }));
}

export interface EarningsTransferResult {
  amountBase: bigint;
  itemsCount: number;
  fundedOnPlatform: boolean;
  subscriptionId?: string;
}

/**
 * Transfer Daily ROI (`payable` return_accruals) or Matching bonus (`program_rewards`)
 * into either Compounding (active plan subscription) or Withdrawal.
 * Minimum 20 USDT required. Serialized per member via advisory transaction lock.
 */
export async function transferEarnings(
  webPool: pg.Pool,
  workerPool: pg.Pool,
  args: {
    userId: string;
    source: EarningsSource;
    destination: TransferDestination;
    amount?: string;
    tokenId?: number;
    durationDays?: number;
    idempotencyKey: string;
    actor: Actor;
  },
): Promise<EarningsTransferResult> {
  const durationDays = args.destination === 'compounding' ? normalizeCompoundingDuration(args.durationDays) : 90;
  if ((await getAccountStatus(webPool, args.userId)) !== 'active') {
    throw new EarningsTransferError('Your account must be active to transfer earnings', 'account_inactive');
  }

  const token = args.tokenId
    ? await getToken(webPool, args.tokenId)
    : await maybeOne<{ id: number }>(
        webPool,
        `select t.id from public.supported_tokens t
           join public.supported_networks n on n.id = t.network_id
          where t.status = 'active' and n.status = 'active' and not t.is_native
          order by t.is_test_token asc, t.id desc limit 1`,
      ).then((r) => (r ? getToken(webPool, Number(r.id)) : null));
  if (!token) throw new EarningsTransferError('No active token configured', 'token_unavailable');

  const minBase = parseUnits(MIN_EARNINGS_TRANSFER_USD, token.decimals);
  const requestedBase = args.amount?.trim() ? parseUnits(args.amount.trim(), token.decimals) : null;

  // Idempotency fast-path before creating any pending subscription or pre-approvals.
  const key = `transfer:${args.source}:${args.destination}:${args.userId}:${args.idempotencyKey}`;
  const prior = await maybeOne<{ id: string; metadata: Record<string, unknown> }>(
    webPool,
    'select id, metadata from public.journal_entries where idempotency_key = $1',
    [key],
  );
  if (prior) {
    return {
      amountBase: parseBase((prior.metadata?.amountBase as string | undefined) ?? '0'),
      itemsCount: Number(prior.metadata?.itemsCount ?? 0),
      fundedOnPlatform: Boolean(prior.metadata?.fundedOnPlatform),
      subscriptionId: prior.metadata?.subscriptionId as string | undefined,
    };
  }

  // Pre-step as app_web:
  // 1) Approve matching rewards (`pending -> approved`) to satisfy reviewed_fields & program_rewards_guard.
  // 2) Insert any new `plan_subscriptions` row (`funding = 'offline'`) because `plan_subscriptions_source_guard()`
  //    restricts worker inserts to auto-enrolment deposit rows, while web inserts are permitted.
  let preApprovedIds: string[] = [];
  let prePickedRoiIds: string[] | null = null;
  let createdPendingSubId: string | undefined;
  let compoundingPlan: { id: string; name: string } | null = null;

  if (args.source === 'matching_bonus' || args.destination === 'compounding') {
    const pre = await withTransaction(webPool, async (db) => {
      await db.query("select pg_advisory_xact_lock(hashtext('earnings_transfer:' || $1::text))", [args.userId]);
      let ids: string[] = [];
      let sum = 0n;

      if (args.source === 'daily_roi') {
        const rows = await many<{ id: string; amount_base: string }>(
          db,
          `select id, amount_base::text from public.return_accruals
            where user_id = $1 and token_id = $2 and status = 'payable'
            order by accrual_date, id`,
          [args.userId, token.id],
        );
        const sel = selectDiscreteItemsForTransfer(
          rows.map((r) => ({ id: String(r.id), amount: parseBase(r.amount_base) })),
          minBase,
          requestedBase,
        );
        ids = sel.picked.map((p) => p.id);
        sum = sel.total;
      } else {
        const rows = await many<{ id: string; amount_base: string; status: string }>(
          db,
          `select id, amount_base::text, status from public.program_rewards
            where beneficiary_user_id = $1 and token_id = $2 and kind = 'matching' and status in ('pending', 'approved')
            order by created_at, id for update`,
          [args.userId, token.id],
        );
        const sel = selectDiscreteItemsForTransfer(
          rows.map((r) => ({ id: r.id, amount: parseBase(r.amount_base), status: r.status })),
          minBase,
          requestedBase,
        );
        const note = `Member transferred matching bonus to ${args.destination}`;
        for (const item of sel.picked) {
          if (item.status === 'pending') {
            await db.query(
              "update public.program_rewards set status = 'approved', reviewed_by = $2, reviewed_at = now(), review_note = $3 where id = $1 and status = 'pending'",
              [item.id, args.userId, note],
            );
          }
        }
        ids = sel.picked.map((p) => p.id);
        sum = sel.total;
      }

      let subId: string | undefined;
      let planInfo: { id: string; name: string } | null = null;
      if (args.destination === 'compounding') {
        const plan = await maybeOne<{ id: string; name: string; min_principal_base: string }>(
          db,
          `select id, name, min_principal_base::text from public.return_plans
            where token_id = $1 and status = 'active'
            order by auto_enroll desc, activated_at desc limit 1`,
          [token.id],
        );
        if (!plan) throw new EarningsTransferError('No active compounding plan is open right now', 'plan_unavailable');
        if (sum < parseBase(plan.min_principal_base)) {
          throw new EarningsTransferError('Transfer amount is below the active plan minimum', 'below_minimum');
        }
        planInfo = { id: plan.id, name: plan.name };

        const clientKey = `cmp-${crypto.createHash('sha256').update(key).digest('hex').slice(0, 32)}`;
        const ref = `${args.source === 'daily_roi' ? 'Compounded from Daily ROI' : 'Compounded from Matching bonus'} (${durationDays}d)`;
        const ins = await maybeOne<{ id: string }>(
          db,
          `insert into public.plan_subscriptions (user_id, plan_id, token_id, principal_base, client_key, funding, offline_reference, recorded_by)
           values ($1, $2, $3, $4, $5, 'offline', $6, $7)
           on conflict (user_id, client_key) do nothing
           returning id`,
          [args.userId, plan.id, token.id, sum.toString(), clientKey, ref, args.userId],
        );
        if (ins) {
          subId = ins.id;
        } else {
          const existingSub = await one<{ id: string; status: string }>(
            db,
            'select id, status from public.plan_subscriptions where user_id = $1 and client_key = $2 for update',
            [args.userId, clientKey],
          );
          if (existingSub.status !== 'pending') {
            throw new EarningsTransferError('This transfer key has already been processed', 'conflict');
          }
          subId = existingSub.id;
        }
      }

      return { ids, subId, planInfo };
    });
    preApprovedIds = args.source === 'matching_bonus' ? pre.ids : [];
    prePickedRoiIds = args.source === 'daily_roi' && args.destination === 'compounding' ? pre.ids : null;
    createdPendingSubId = pre.subId;
    compoundingPlan = pre.planInfo;
  }

  try {
    return await withTransaction(workerPool, async (db) => {
      await db.query("select pg_advisory_xact_lock(hashtext('earnings_transfer:' || $1::text))", [args.userId]);
      await db.query("select pg_advisory_xact_lock(hashtext('earnings_wd:' || $1::text || ':' || $2::text))", [args.userId, token.id]);

      const existingEntry = await maybeOne<{ id: string; metadata: Record<string, unknown> }>(
        db,
        'select id, metadata from public.journal_entries where idempotency_key = $1',
        [key],
      );
      if (existingEntry) {
        return {
          amountBase: parseBase((existingEntry.metadata?.amountBase as string | undefined) ?? '0'),
          itemsCount: Number(existingEntry.metadata?.itemsCount ?? 0),
          fundedOnPlatform: Boolean(existingEntry.metadata?.fundedOnPlatform),
          subscriptionId: existingEntry.metadata?.subscriptionId as string | undefined,
        };
      }

      let pickedItems: Array<{ id: string; amount: bigint }>;
      let pickedIds: string[];
      let pickedSum: bigint;
      if (args.source === 'daily_roi') {
        const rows = prePickedRoiIds
          ? await many<{ id: string; amount_base: string }>(
              db,
              `select id, amount_base::text from public.return_accruals
                where user_id = $1 and token_id = $2 and status = 'payable' and id = any($3::bigint[])
                order by accrual_date, id for update`,
              [args.userId, token.id, prePickedRoiIds.map((id) => BigInt(id).toString())],
            )
          : await many<{ id: string; amount_base: string }>(
              db,
              `select id, amount_base::text from public.return_accruals
                where user_id = $1 and token_id = $2 and status = 'payable'
                order by accrual_date, id for update`,
              [args.userId, token.id],
            );
        const sel = selectDiscreteItemsForTransfer(
          rows.map((r) => ({ id: String(r.id), amount: parseBase(r.amount_base) })),
          minBase,
          requestedBase,
        );
        pickedItems = sel.picked;
        pickedIds = sel.picked.map((p) => p.id);
        pickedSum = sel.total;
      } else {
        const rows = await many<{ id: string; amount_base: string }>(
          db,
          `select id, amount_base::text from public.program_rewards
            where beneficiary_user_id = $1 and token_id = $2 and kind = 'matching' and status = 'approved' and id = any($3::uuid[])
            order by created_at, id for update`,
          [args.userId, token.id, preApprovedIds],
        );
        const sel = selectDiscreteItemsForTransfer(
          rows.map((r) => ({ id: r.id, amount: parseBase(r.amount_base) })),
          minBase,
          requestedBase,
        );
        pickedItems = sel.picked;
        pickedIds = sel.picked.map((p) => p.id);
        pickedSum = sel.total;
      }

      let subscriptionId: string | undefined;
      let fundedOnPlatform = false;
      let entryId: string;

      if (args.destination === 'compounding') {
        if (!createdPendingSubId || !compoundingPlan) {
          throw new EarningsTransferError('Compounding subscription preparation missing', 'internal_error');
        }
        subscriptionId = createdPendingSubId;
        const outcome = await openSubscription(db, subscriptionId, args.actor);
        if (outcome === 'failed') {
          throw new EarningsTransferError('Could not activate compounding subscription', 'plan_unavailable');
        }

        if (args.source === 'daily_roi') {
          const payable = await ensureAccount(db, 'return_payable', token.id, { userId: args.userId });
          const cost = await ensureAccount(db, 'return_cost', token.id);
          entryId = await postEntry(db, {
            idempotencyKey: key,
            eventType: 'roi_to_compounding',
            sourceType: 'user',
            sourceId: args.userId,
            description: `Daily ROI transferred to compounding (${compoundingPlan.name}, ${durationDays}d)`,
            postedBy: `${args.actor.type}:${args.actor.id}`,
            lines: transfer(payable, cost, pickedSum),
            metadata: { userId: args.userId, tokenId: token.id, amountBase: pickedSum.toString(), itemsCount: pickedIds.length, destination: 'compounding', subscriptionId, durationDays },
          });
        } else {
          const eq = await ensureAccount(db, 'owner_equity', token.id);
          entryId = await postEntry(db, {
            idempotencyKey: key,
            eventType: 'matching_to_compounding',
            sourceType: 'user',
            sourceId: args.userId,
            description: `Matching bonus transferred to compounding (${compoundingPlan.name}, ${durationDays}d)`,
            postedBy: `${args.actor.type}:${args.actor.id}`,
            lines: transfer(eq, eq, pickedSum),
            metadata: { userId: args.userId, tokenId: token.id, amountBase: pickedSum.toString(), itemsCount: pickedIds.length, destination: 'compounding', subscriptionId, durationDays },
          });
        }
      } else {
      // Destination: withdrawal
      if (args.source === 'daily_roi') {
        const reserve = await ensureAccount(db, 'return_reserve', token.id);
        const cost = await ensureAccount(db, 'return_cost', token.id);
        const payable = await ensureAccount(db, 'return_payable', token.id, { userId: args.userId });
        const cash = await ensureAccount(db, 'user_cash', token.id, { userId: args.userId });
        const [first, second] = BigInt(reserve) < BigInt(cost) ? [reserve, cost] : [cost, reserve];
        await lockBalance(db, first);
        await lockBalance(db, second);
        const reserveAvail = await balanceByPurpose(db, 'return_reserve', token.id);
        if (reserveAvail >= pickedSum) {
          fundedOnPlatform = true;
          entryId = await postEntry(db, {
            idempotencyKey: key,
            eventType: 'return_settled',
            sourceType: 'user',
            sourceId: args.userId,
            description: 'Daily ROI transferred to withdrawal balance',
            postedBy: `${args.actor.type}:${args.actor.id}`,
            lines: [...transfer(payable, cash, pickedSum), ...transfer(reserve, cost, pickedSum)],
            metadata: { userId: args.userId, tokenId: token.id, amountBase: pickedSum.toString(), itemsCount: pickedIds.length, destination: 'withdrawal', fundedOnPlatform: true },
          });
        } else {
          entryId = await postEntry(db, {
            idempotencyKey: key,
            eventType: 'roi_to_withdrawal',
            sourceType: 'user',
            sourceId: args.userId,
            description: 'Daily ROI transferred to withdrawal balance',
            postedBy: `${args.actor.type}:${args.actor.id}`,
            lines: transfer(payable, cost, pickedSum),
            metadata: { userId: args.userId, tokenId: token.id, amountBase: pickedSum.toString(), itemsCount: pickedIds.length, destination: 'withdrawal', fundedOnPlatform: false },
          });
        }
      } else {
        const fund = await ensureAccount(db, 'referral_reward_fund', token.id);
        const fundAvail = await lockBalance(db, fund);
        const cash = await ensureAccount(db, 'user_cash', token.id, { userId: args.userId });
        if (fundAvail >= pickedSum) {
          fundedOnPlatform = true;
          entryId = await postEntry(db, {
            idempotencyKey: key,
            eventType: 'program_reward',
            sourceType: 'user',
            sourceId: args.userId,
            description: 'Matching bonus transferred to withdrawal balance',
            postedBy: `${args.actor.type}:${args.actor.id}`,
            lines: transfer(fund, cash, pickedSum),
            metadata: { userId: args.userId, tokenId: token.id, amountBase: pickedSum.toString(), itemsCount: pickedIds.length, destination: 'withdrawal', fundedOnPlatform: true },
          });
        } else {
          const eq = await ensureAccount(db, 'owner_equity', token.id);
          entryId = await postEntry(db, {
            idempotencyKey: key,
            eventType: 'matching_to_withdrawal',
            sourceType: 'user',
            sourceId: args.userId,
            description: 'Matching bonus transferred to withdrawal balance',
            postedBy: `${args.actor.type}:${args.actor.id}`,
            lines: transfer(eq, eq, pickedSum),
            metadata: { userId: args.userId, tokenId: token.id, amountBase: pickedSum.toString(), itemsCount: pickedIds.length, destination: 'withdrawal', fundedOnPlatform: false },
          });
        }
      }
    }

    const eq = await ensureAccount(db, 'owner_equity', token.id);
    for (let i = 0; i < pickedItems.length; i++) {
      const item = pickedItems[i]!;
      const itemEntryId =
        i === 0
          ? entryId
          : await postEntry(db, {
              idempotencyKey: `${key}:item:${item.id}`,
              eventType: 'transfer_item_settled',
              sourceType: args.source === 'daily_roi' ? 'return_accrual' : 'program_reward',
              sourceId: item.id,
              description: `Transferred earnings item link (${args.source})`,
              postedBy: `${args.actor.type}:${args.actor.id}`,
              lines: transfer(eq, eq, item.amount > 0n ? item.amount : 1n),
              metadata: { parentEntryId: entryId, userId: args.userId, tokenId: token.id },
            });
      if (args.source === 'daily_roi') {
        await db.query("update public.return_accruals set status = 'settled', settle_entry_id = $2, settled_at = now() where id = $1", [
          BigInt(item.id).toString(),
          itemEntryId,
        ]);
      } else {
        await db.query("update public.program_rewards set status = 'posted', entry_id = $2, posted_at = now(), error = null where id = $1", [
          item.id,
          itemEntryId,
        ]);
      }
    }

    await recordAudit(db, args.actor, 'earnings.transferred', { type: 'user', id: args.userId }, {
      source: args.source,
      destination: args.destination,
      amountBase: pickedSum.toString(),
      itemsCount: pickedIds.length,
      fundedOnPlatform,
      subscriptionId: subscriptionId ?? null,
    });
    await notify(db, {
      userId: args.userId,
      kind: 'earnings_transferred',
      payload: { source: args.source, destination: args.destination, amountBase: pickedSum.toString(), tokenId: token.id },
      dedupeKey: key,
    });

    return { amountBase: pickedSum, itemsCount: pickedIds.length, fundedOnPlatform, subscriptionId };
    });
  } catch (err) {
    if (createdPendingSubId) {
      await webPool
        .query("update public.plan_subscriptions set status = 'cancelled', error = $2 where id = $1 and status = 'pending'", [
          createdPendingSubId,
          err instanceof Error ? err.message.slice(0, 300) : 'transfer failed',
        ])
        .catch(() => undefined);
    }
    throw err;
  }
}

export interface CompoundingPosition {
  subscriptionId: string;
  source: EarningsSource;
  planName: string;
  dailyRatePpm: number;
  amountBase: bigint;
  accruedBase: bigint;
  symbol: string;
  decimals: number;
  tokenId: number;
  durationDays: number;
  startedAt: Date;
  unlockAt: Date;
  daysLeft: number;
  unlocked: boolean;
  withdrawn: boolean;
  status: string;
}

export interface CompoundingSummary {
  positions: CompoundingPosition[];
  activeBalanceBase: bigint;
  unlockedBalanceBase: bigint;
  accruedTotalBase: bigint;
}

/**
 * Compounding positions created from Daily ROI or Matching bonus transfers,
 * with live lock countdown and duration-gated withdrawal eligibility.
 */
export async function compoundingSummary(db: Db, userId: string, tokenId?: number): Promise<CompoundingSummary> {
  const rows = await many<{
    subscription_id: string;
    event_type: string;
    plan_name: string;
    daily_rate_ppm: number;
    amount_base: string;
    accrued_base: string;
    symbol: string;
    decimals: number;
    token_id: number;
    duration_days: number | null;
    started_at: Date;
    status: string;
    withdrawn: boolean;
  }>(
    db,
    `select s.id as subscription_id,
            e.event_type,
            p.name as plan_name,
            p.daily_rate_ppm,
            s.principal_base::text as amount_base,
            coalesce((select sum(a.amount_base) from public.return_accruals a where a.subscription_id = s.id), 0)::text as accrued_base,
            t.symbol,
            t.decimals,
            s.token_id,
            nullif(e.metadata->>'durationDays', '')::int as duration_days,
            coalesce(s.activated_at, e.posted_at) as started_at,
            s.status,
            exists (
              select 1 from public.journal_entries we
               where we.event_type = 'compounding_to_withdrawal'
                 and we.source_type = 'user' and we.source_id = $1::text
                 and we.metadata->>'subscriptionId' = s.id::text
            ) as withdrawn
       from public.journal_entries e
       join public.plan_subscriptions s on s.id = (e.metadata->>'subscriptionId')::uuid and s.user_id = $1
       join public.return_plans p on p.id = s.plan_id
       join public.supported_tokens t on t.id = s.token_id
      where e.event_type in ('roi_to_compounding', 'matching_to_compounding')
        and e.source_type = 'user'
        and e.source_id = $1::text
        and ($2::smallint is null or s.token_id = $2)
      order by coalesce(s.activated_at, e.posted_at) desc, e.id desc`,
    [userId, tokenId ?? null],
  );

  const nowMs = Date.now();
  const positions: CompoundingPosition[] = rows.map((r) => {
    const durationDays = r.duration_days && r.duration_days > 0 ? r.duration_days : 90;
    const startedAt = new Date(r.started_at);
    const unlockAt = compoundingUnlockDate(startedAt, durationDays);
    const withdrawn = r.withdrawn || r.status === 'redeemed' || r.status === 'redeem_requested';
    return {
      subscriptionId: r.subscription_id,
      source: r.event_type === 'roi_to_compounding' ? 'daily_roi' : 'matching_bonus',
      planName: r.plan_name,
      dailyRatePpm: r.daily_rate_ppm,
      amountBase: parseBase(r.amount_base),
      accruedBase: parseBase(r.accrued_base),
      symbol: r.symbol,
      decimals: Number(r.decimals),
      tokenId: Number(r.token_id),
      durationDays,
      startedAt,
      unlockAt,
      daysLeft: Math.max(0, Math.ceil((unlockAt.getTime() - nowMs) / 86_400_000)),
      unlocked: nowMs >= unlockAt.getTime(),
      withdrawn,
      status: r.status,
    };
  });

  const active = positions.filter((p) => !p.withdrawn && p.status === 'active');
  return {
    positions,
    activeBalanceBase: active.reduce((s, p) => s + p.amountBase, 0n),
    unlockedBalanceBase: active.filter((p) => p.unlocked).reduce((s, p) => s + p.amountBase, 0n),
    accruedTotalBase: positions.reduce((s, p) => s + p.accruedBase, 0n),
  };
}

/**
 * Move a matured compounding position into the member's Withdrawal balance once
 * its compounding duration has elapsed.
 */
export async function withdrawCompoundingPosition(
  webPool: pg.Pool,
  workerPool: pg.Pool,
  args: { userId: string; subscriptionId: string; idempotencyKey: string; actor: Actor },
): Promise<{ amountBase: bigint; subscriptionId: string }> {
  if ((await getAccountStatus(webPool, args.userId)) !== 'active') {
    throw new EarningsTransferError('Your account must be active to withdraw compounding funds', 'account_inactive');
  }

  const key = `compounding:withdraw:${args.userId}:${args.subscriptionId}`;
  const prior = await maybeOne<{ id: string; metadata: Record<string, unknown> }>(
    webPool,
    'select id, metadata from public.journal_entries where idempotency_key = $1',
    [key],
  );
  if (prior) {
    return {
      amountBase: parseBase((prior.metadata?.amountBase as string | undefined) ?? '0'),
      subscriptionId: args.subscriptionId,
    };
  }

  // Validate lock expiry and mark subscription `redeem_requested` via app_web (per column grants).
  const pos = await withTransaction(webPool, async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtext('compounding_wd:' || $1::text))", [args.subscriptionId]);
    const row = await maybeOne<{
      id: string;
      token_id: number;
      principal_base: string;
      status: string;
      started_at: Date;
      duration_days: number | null;
    }>(
      db,
      `select s.id, s.token_id, s.principal_base::text, s.status,
              coalesce(s.activated_at, e.posted_at) as started_at,
              nullif(e.metadata->>'durationDays', '')::int as duration_days
         from public.plan_subscriptions s
         join public.journal_entries e
           on e.event_type in ('roi_to_compounding', 'matching_to_compounding')
          and e.source_type = 'user' and e.source_id = $1::text
          and e.metadata->>'subscriptionId' = s.id::text
        where s.id = $2 and s.user_id = $1 for update of s`,
      [args.userId, args.subscriptionId],
    );
    if (!row) throw new EarningsTransferError('Compounding position not found', 'not_found');
    if (row.status === 'redeemed') throw new EarningsTransferError('This compounding balance has already been withdrawn', 'already_withdrawn');

    const durationDays = row.duration_days && row.duration_days > 0 ? row.duration_days : 90;
    const unlockAt = compoundingUnlockDate(new Date(row.started_at), durationDays);
    if (Date.now() < unlockAt.getTime()) {
      throw new EarningsTransferError(`Compounding funds unlock on ${unlockAt.toISOString().slice(0, 10)} (${durationDays}-day duration)`, 'locked');
    }

    if (row.status === 'active') {
      await db.query("update public.plan_subscriptions set status = 'redeem_requested', redeem_requested_at = now() where id = $1 and status = 'active'", [row.id]);
    } else if (row.status !== 'redeem_requested') {
      throw new EarningsTransferError(`Compounding position cannot be withdrawn in state ${row.status}`, 'invalid_state');
    }
    return { tokenId: Number(row.token_id), amountBase: parseBase(row.principal_base), durationDays };
  });

  return withTransaction(workerPool, async (db) => {
    await db.query("select pg_advisory_xact_lock(hashtext('compounding_wd:' || $1::text))", [args.subscriptionId]);
    await db.query("select pg_advisory_xact_lock(hashtext('earnings_wd:' || $1::text || ':' || $2::text))", [args.userId, pos.tokenId]);

    const existing = await maybeOne<{ id: string }>(db, 'select id from public.journal_entries where idempotency_key = $1', [key]);
    if (existing) return { amountBase: pos.amountBase, subscriptionId: args.subscriptionId };

    await redeemSubscription(db, args.subscriptionId, args.actor);

    const eq = await ensureAccount(db, 'owner_equity', pos.tokenId);
    await postEntry(db, {
      idempotencyKey: key,
      eventType: 'compounding_to_withdrawal',
      sourceType: 'user',
      sourceId: args.userId,
      description: `Compounding balance moved to withdrawal after ${pos.durationDays}-day duration`,
      postedBy: `${args.actor.type}:${args.actor.id}`,
      lines: transfer(eq, eq, pos.amountBase),
      metadata: {
        userId: args.userId,
        tokenId: pos.tokenId,
        amountBase: pos.amountBase.toString(),
        subscriptionId: args.subscriptionId,
        destination: 'withdrawal',
        durationDays: pos.durationDays,
      },
    });

    await recordAudit(db, args.actor, 'compounding.withdrawn', { type: 'plan_subscription', id: args.subscriptionId }, {
      tokenId: pos.tokenId,
      amountBase: pos.amountBase.toString(),
      durationDays: pos.durationDays,
    });
    await notify(db, {
      userId: args.userId,
      kind: 'compounding_withdrawn',
      payload: { subscriptionId: args.subscriptionId, amountBase: pos.amountBase.toString(), tokenId: pos.tokenId },
      dedupeKey: key,
    });
    return { amountBase: pos.amountBase, subscriptionId: args.subscriptionId };
  });
}
