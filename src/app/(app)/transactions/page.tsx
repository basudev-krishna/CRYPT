import type { Metadata } from 'next';
import { pageUser } from '@/server/http/auth';
import { webDb } from '@/server/db';
import { listActiveTokens, listActivity } from '@/server/queries/user';
import { memberHolding, microToBase } from '@/server/offchain/holdings';
import { listUnpostedMatchingRewards } from '@/server/referrals/program';
import { listEarningsTransfers } from '@/server/returns/transfers';
import { maybeOne } from '@/server/db-core';
import { heldLabel } from '@/components/ui/offchain';
import { Card, EmptyState, Mono, PagerLinks, PageHeader, Table, Td } from '@/components/ui/primitives';
import { Money } from '@/components/ui/money';
import { EVENT_LABELS } from '@/components/ui/status';
import { dateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Transactions' };

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const user = await pageUser();
  const { before } = await searchParams;
  const db = webDb();
  const cursor = before && /^\d+$/.test(before) ? before : undefined;
  const [items, tokens, holding, matching, earningsTransfers, upper] = await Promise.all([
    listActivity(db, user.id, 50, cursor),
    listActiveTokens(db),
    memberHolding(db, user.id),
    listUnpostedMatchingRewards(db, user.id, 200, true).catch(() => []),
    listEarningsTransfers(db, user.id, 100).catch(() => []),
    cursor ? maybeOne<{ posted_at: Date }>(db, 'select posted_at from public.journal_entries where id = $1', [cursor]) : Promise.resolve(null),
  ]);
  const dec = tokens[0]?.decimals ?? 6;
  // Entries the administrator recorded and matching rewards, shown in the same date window as this page of ledger entries.
  const full = items.length === 50;
  const lowerAt = full ? new Date(items[items.length - 1]!.postedAt).getTime() : -Infinity;
  const upperAt = upper ? new Date(upper.posted_at).getTime() : Infinity;
  const itemEntryIds = new Set(items.map((i) => i.entryId));
  const rows = [
    ...items.map((a) => ({
      key: `l:${a.entryId}`,
      at: new Date(a.postedAt),
      label: EVENT_LABELS[a.eventType] ?? a.eventType,
      description: a.description,
      cash: a.cashDelta,
      pending: a.pendingDelta,
      reserved: a.reservedDelta,
      ref: `#${a.entryId}`,
    })),
    ...(holding?.entries ?? [])
      .filter((e) => {
        const t = new Date(e.createdAt).getTime();
        return t >= lowerAt && t < upperAt;
      })
      .map((e) => ({
        key: `h:${e.id}`,
        at: new Date(e.createdAt),
        label: heldLabel(e),
        description: e.reason,
        cash: microToBase(e.amountMicro, dec),
        pending: 0n,
        reserved: 0n,
        ref: 'By administrator',
      })),
    ...matching
      .filter((m) => {
        const t = new Date(m.created_at).getTime();
        return t >= lowerAt && t < upperAt;
      })
      .map((m) => {
        if (m.kind === 'rank') {
          return {
            key: `m:${m.id}`,
            at: new Date(m.created_at),
            label: 'Rank bonus',
            description: `Rank ${m.rank_code ?? '—'} bonus`,
            cash: BigInt(m.amount_base),
            pending: 0n,
            reserved: 0n,
            ref: 'Rank',
          };
        }
        const ratePct = m.rate_bps !== null ? `${(m.rate_bps / 100).toFixed(m.rate_bps % 100 === 0 ? 0 : 2)}%` : '';
        return {
          key: `m:${m.id}`,
          at: new Date(m.created_at),
          label: 'Matching bonus',
          description: `Level ${m.level ?? '—'}${ratePct ? ` (${ratePct})` : ''}${m.source_code ? ` from ${m.source_code}` : ''}`,
          cash: BigInt(m.amount_base),
          pending: 0n,
          reserved: 0n,
          ref: 'Matching',
        };
      }),
    ...earningsTransfers
      .filter((t) => {
        if (itemEntryIds.has(t.entryId)) return false;
        const ts = new Date(t.postedAt).getTime();
        return ts >= lowerAt && ts < upperAt;
      })
      .map((t) => ({
        key: `t:${t.entryId}`,
        at: new Date(t.postedAt),
        label: EVENT_LABELS[t.eventType] ?? t.eventType,
        description: t.description,
        cash: t.amountBase,
        pending: 0n,
        reserved: 0n,
        ref: `#${t.entryId}`,
      })),
  ].sort((x, y) => y.at.getTime() - x.at.getTime());
  return (
    <>
      <PageHeader title="Transactions" description="Every entry affecting your account, including deposits, matching bonuses, rewards and balance changes recorded by the administrator. Entries are immutable; corrections appear as separate entries." />
      <Card>
        <Table head={['Date', 'Event', 'Description', 'Amount', 'Pending investment', 'Reserved', 'Entry']} empty={rows.length ? null : <EmptyState title="No transactions yet" />}>
          {rows.map((a) => (
            <tr key={a.key}>
              <Td className="whitespace-nowrap text-fg-muted">{dateTime(a.at)}</Td>
              <Td>{a.label}</Td>
              <Td className="max-w-xs truncate text-fg-muted" title={a.description}>{a.description}</Td>
              <Td>{a.cash !== 0n ? <Money value={a.cash} decimals={dec} signed colored maxFraction={6} /> : ''}</Td>
              <Td>{a.pending !== 0n ? <Money value={a.pending} decimals={dec} signed maxFraction={6} /> : ''}</Td>
              <Td>{a.reserved !== 0n ? <Money value={a.reserved} decimals={dec} signed maxFraction={6} /> : ''}</Td>
              <Td><Mono>{a.ref}</Mono></Td>
            </tr>
          ))}
        </Table>
        <PagerLinks
          summary={rows.length ? `${rows.length} ${rows.length === 1 ? 'entry' : 'entries'} on this page${cursor ? ' (older entries)' : ''}` : null}
          prevHref={cursor ? '/transactions' : null}
          prevLabel="Newest"
          nextHref={full ? `/transactions?before=${items[items.length - 1]?.entryId}` : null}
          nextLabel="Older"
        />
      </Card>
    </>
  );
}
