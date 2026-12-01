/**
 * Operator withdrawals: the operator's own money taken back out of the
 * watch-only group wallet (a test transfer returned, float moved elsewhere).
 *
 *   D operator_float   C treasury_hot
 *
 * Recorded by an administrator from the transaction hash, after reading it on
 * chain: it must send the token out of the group wallet, and the amount and
 * destination are taken from the chain, never typed. Posted by the worker
 * only while the operator float covers it, so member money can never be
 * booked out this way; otherwise it waits with a reason. Retrying either step
 * is harmless (unique tx hash + log index, status check under lock, ledger
 * idempotency key). With one administrator there is no second approver, so
 * each record needs a reason, is audited and raises a high-severity alert.
 */
import { many, maybeOne, one, type Db } from '../db-core';
import { parseBase } from '@/lib/money';
import { ensureAccount, lockBalance, postEntry, transfer } from '../ledger/ledger';
import { findTokenByContract } from '../chains/registry';
import type { ChainAdapter } from '../chains/types';
import { isControlEnabled, raiseRiskEvent, recordAudit, type Actor } from '../ops';

export class OperatorWithdrawalError extends Error {
  override name = 'OperatorWithdrawalError';
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

const MIN_REASON = 10;

/** Record an outgoing group-wallet transfer as operator money taken out. Returns the record (existing on retry). */
export async function recordOperatorWithdrawal(
  db: Db,
  adapter: ChainAdapter,
  args: { txHash: string; reason: string; staffUserId: string; actor: Actor },
): Promise<{ id: string; replayed: boolean }> {
  const reason = args.reason.trim();
  if (reason.length < MIN_REASON) throw new OperatorWithdrawalError(`A reason of at least ${MIN_REASON} characters is required`, 'reason_required');
  const txHash = args.txHash.trim().toLowerCase();
  if (!/^(sim:)?0x[0-9a-f]{64}$/.test(txHash)) throw new OperatorWithdrawalError('That is not a transaction hash (0x followed by 64 hex characters)', 'invalid_tx_hash');
  const networkId = adapter.network.id;

  const existing = await maybeOne<{ id: string }>(db, 'select id from public.operator_withdrawals where network_id = $1 and tx_hash = $2 order by log_index limit 1', [networkId, txHash]);
  if (existing) return { id: existing.id, replayed: true };
  const payout = await maybeOne<{ x: number }>(
    db,
    'select 1 as x from public.manual_payouts where tx_hash = $1 union all select 1 from public.withdrawal_transactions where tx_hash = $1 limit 1',
    [txHash],
  );
  if (payout) throw new OperatorWithdrawalError('This transaction is a member payout, already recorded with its withdrawal', 'tx_hash_reused');

  const wallets = await many<{ id: number; address: string }>(db, 'select id, address from public.treasury_wallets where network_id = $1 and is_active', [networkId]);
  if (!wallets.length) throw new OperatorWithdrawalError('No group wallet is configured for this network', 'invalid_state');

  const lookup = await adapter.lookupTransaction(txHash);
  if (lookup.status === 'not_found') throw new OperatorWithdrawalError('That transaction was not found on this network. Check the hash and the network.', 'tx_not_found');
  if (lookup.status === 'pending') throw new OperatorWithdrawalError('That transaction is not mined yet. Record it once it shows as successful.', 'tx_pending');
  if (lookup.status === 'failed') throw new OperatorWithdrawalError('That transaction failed on chain, so nothing left the wallet.', 'tx_failed');

  // The transfer out of a group wallet, in a token the platform tracks.
  let match: { wallet: { id: number; address: string }; tokenId: number; to: string; amount: bigint; logIndex: number } | null = null;
  for (const t of lookup.transfers) {
    const wallet = wallets.find((w) => w.address.toLowerCase() === t.from);
    if (!wallet || t.amount <= 0n || wallets.some((w) => w.address.toLowerCase() === t.to)) continue;
    const token = await findTokenByContract(db, networkId, t.tokenContract);
    if (!token || token.isNative) continue;
    if (match) throw new OperatorWithdrawalError('This transaction moves money out of the group wallet more than once; record it with support', 'tx_ambiguous');
    match = { wallet, tokenId: token.id, to: t.to, amount: t.amount, logIndex: t.logIndex };
  }
  if (!match) throw new OperatorWithdrawalError('That transaction does not send a tracked token out of the group wallet', 'tx_mismatch');

  const row = await one<{ id: string }>(
    db,
    `insert into public.operator_withdrawals (network_id, token_id, treasury_wallet_id, tx_hash, log_index, destination, amount_base, reason, created_by)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (network_id, tx_hash, log_index) do nothing returning id`,
    [networkId, match.tokenId, match.wallet.id, txHash, match.logIndex, match.to, match.amount.toString(), reason, args.staffUserId],
  ).catch(async (err: unknown) => {
    // A concurrent retry inserted it first (no row returned).
    const again = await maybeOne<{ id: string }>(db, 'select id from public.operator_withdrawals where network_id = $1 and tx_hash = $2 and log_index = $3', [networkId, txHash, match.logIndex]);
    if (again) return again;
    throw err;
  });
  const details = { txHash, destination: match.to, amountBase: match.amount.toString(), tokenId: match.tokenId, reason };
  await recordAudit(db, args.actor, 'treasury.operator_withdrawal_recorded', { type: 'operator_withdrawal', id: row.id }, details);
  await raiseRiskEvent(db, { kind: 'admin_operator_withdrawal', severity: 'high', subjectType: 'operator_withdrawal', subjectId: row.id, details });
  return { id: row.id, replayed: false };
}

export async function cancelOperatorWithdrawal(db: Db, args: { id: string; reason: string; actor: Actor }): Promise<void> {
  const reason = args.reason.trim();
  if (reason.length < MIN_REASON) throw new OperatorWithdrawalError(`A reason of at least ${MIN_REASON} characters is required`, 'reason_required');
  const res = await db.query("update public.operator_withdrawals set status = 'cancelled', error = $2 where id = $1 and status = 'pending'", [args.id, `cancelled: ${reason}`]);
  if (res.rowCount !== 1) throw new OperatorWithdrawalError('Only a pending operator withdrawal can be cancelled', 'invalid_state');
  await recordAudit(db, args.actor, 'treasury.operator_withdrawal_cancelled', { type: 'operator_withdrawal', id: args.id }, { reason });
}

export type OperatorWithdrawalOutcome = 'posted' | 'deferred' | 'unchanged';

/** Worker: post a pending operator withdrawal while the operator float covers it. */
export async function postOperatorWithdrawal(db: Db, id: string, actor: Actor): Promise<OperatorWithdrawalOutcome> {
  const w = await maybeOne<{ id: string; token_id: number; amount_base: string; tx_hash: string; destination: string; reason: string; status: string; error: string | null }>(
    db,
    'select id, token_id, amount_base::text, tx_hash, destination, reason, status, error from public.operator_withdrawals where id = $1 for update',
    [id],
  );
  if (!w || w.status !== 'pending') return 'unchanged';
  if (await isControlEnabled(db, 'allocations_paused')) return 'deferred';
  const tokenId = Number(w.token_id);
  const amount = parseBase(w.amount_base);
  const float = await ensureAccount(db, 'operator_float', tokenId);
  const treasury = await ensureAccount(db, 'treasury_hot', tokenId);
  // Lock both balances in a fixed order (lower account id first), like post_entry does.
  const [first, second] = BigInt(float) < BigInt(treasury) ? [float, treasury] : [treasury, float];
  const locked = new Map([[first, await lockBalance(db, first)], [second, await lockBalance(db, second)]]);
  if (locked.get(float)! < amount) {
    // Fail closed: never book member money out. Record the receipt it came from as operator float first.
    const reason = 'operator float is too low: record the money that came in as an operator float top-up first';
    if (w.error !== reason) {
      await db.query('update public.operator_withdrawals set error = $2 where id = $1', [w.id, reason]);
      await raiseRiskEvent(db, { kind: 'operator_withdrawal_held', severity: 'medium', subjectType: 'operator_withdrawal', subjectId: w.id, details: { reason } });
    }
    return 'deferred';
  }
  const entryId = await postEntry(db, {
    idempotencyKey: `operator_withdrawal:${w.id}`,
    eventType: 'operator_withdrawal',
    sourceType: 'operator_withdrawal',
    sourceId: w.id,
    description: `Operator money taken out of the group wallet: ${w.reason}`,
    postedBy: `${actor.type}:${actor.id}`,
    lines: transfer(float, treasury, amount),
    metadata: { txHash: w.tx_hash, destination: w.destination },
  });
  await db.query("update public.operator_withdrawals set status = 'posted', entry_id = $2, posted_at = now(), error = null where id = $1", [w.id, entryId]);
  await recordAudit(db, actor, 'treasury.operator_withdrawal_posted', { type: 'operator_withdrawal', id: w.id }, { entryId });
  return 'posted';
}

export async function listPendingOperatorWithdrawalIds(db: Db): Promise<string[]> {
  return (await many<{ id: string }>(db, "select id from public.operator_withdrawals where status = 'pending' order by created_at limit 100")).map((r) => r.id);
}

export async function listOperatorWithdrawals(db: Db) {
  return many<{ id: string; tx_hash: string; destination: string; amount_base: string; decimals: number; symbol: string; reason: string; status: string; error: string | null; created_at: Date }>(
    db,
    `select o.id, o.tx_hash, o.destination, o.amount_base::text, t.decimals, t.symbol, o.reason, o.status, o.error, o.created_at
       from public.operator_withdrawals o join public.supported_tokens t on t.id = o.token_id
      order by o.created_at desc limit 50`,
  );
}
