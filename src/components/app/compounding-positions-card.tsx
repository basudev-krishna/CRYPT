'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowUpFromLine, Clock, Lock } from 'lucide-react';
import { apiPost, newIdempotencyKey } from '@/lib/api-client';
import { formatUnits } from '@/lib/money';
import { ppmToPercent } from '@/server/returns/math';
import { Badge, Button, Card, CardHeader, EmptyState, Notice, Table, Td } from '@/components/ui/primitives';
import { Money } from '@/components/ui/money';

export interface SerializedCompoundingPosition {
  subscriptionId: string;
  source: 'daily_roi' | 'matching_bonus';
  planName: string;
  dailyRatePpm: number;
  amountBase: string;
  accruedBase: string;
  symbol: string;
  decimals: number;
  durationDays: number;
  startedAtIso: string;
  unlockAtIso: string;
  daysLeft: number;
  unlocked: boolean;
  withdrawn: boolean;
  status: string;
}

interface Props {
  positions: SerializedCompoundingPosition[];
  activeBalanceBase: string;
  unlockedBalanceBase: string;
  accruedTotalBase: string;
  symbol: string;
  decimals: number;
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function CompoundingPositionsCard({
  positions,
  activeBalanceBase,
  unlockedBalanceBase,
  accruedTotalBase,
  symbol,
  decimals,
}: Props) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const activeBalance = BigInt(activeBalanceBase || '0');
  const unlockedBalance = BigInt(unlockedBalanceBase || '0');
  const accruedTotal = BigInt(accruedTotalBase || '0');

  async function withdrawPosition(pos: SerializedCompoundingPosition) {
    setBusyId(pos.subscriptionId);
    setError(null);
    setSuccess(null);
    const res = await apiPost<{ amountBase: string }>(
      '/api/compounding/withdraw',
      { subscriptionId: pos.subscriptionId },
      { idempotencyKey: newIdempotencyKey() },
    );
    setBusyId(null);
    if (!res.ok) {
      setError(res.error ?? 'Could not move compounding balance to withdrawal');
      return;
    }
    const moved = formatUnits(BigInt(res.data?.amountBase ?? pos.amountBase), pos.decimals, { maxFraction: 6 });
    setSuccess(`Moved ${moved} ${pos.symbol} from Compounding to your Withdrawal balance.`);
    router.refresh();
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            Compounding balance &amp; withdrawals
            <Badge tone={unlockedBalance > 0n ? 'success' : 'info'}>
              <Money value={activeBalance} decimals={decimals} symbol={symbol} maxFraction={6} />
            </Badge>
          </span>
        }
        subtitle="Each transfer to Compounding locks for its selected duration and earns daily returns. Once the duration ends, the Withdraw button unlocks here."
        action={
          unlockedBalance > 0n ? (
            <Link
              href="/withdraw"
              className="inline-flex h-8 items-center gap-1 rounded-full border border-gain/30 bg-gain/10 px-3 text-xs font-medium text-gain transition hover:bg-gain/15"
            >
              Matured: {formatUnits(unlockedBalance, decimals, { maxFraction: 4 })} {symbol} ready →
            </Link>
          ) : null
        }
      />

      <dl className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-surface-3/60 p-3.5 ring-1 ring-black/5">
          <dt className="text-xs text-fg-muted">Compounding balance</dt>
          <dd className="mt-1 text-lg font-semibold">
            <Money value={activeBalance} decimals={decimals} symbol={symbol} maxFraction={6} />
          </dd>
          <dd className="mt-0.5 text-[11px] text-fg-subtle">Active compounded principal</dd>
        </div>
        <div className="rounded-xl bg-surface-3/60 p-3.5 ring-1 ring-black/5">
          <dt className="text-xs text-fg-muted">Daily returns accrued</dt>
          <dd className="mt-1 text-lg font-semibold text-gain">
            <Money value={accruedTotal} decimals={decimals} symbol={symbol} maxFraction={6} />
          </dd>
          <dd className="mt-0.5 text-[11px] text-fg-subtle">Earned from compounded positions</dd>
        </div>
        <div className="rounded-xl bg-surface-3/60 p-3.5 ring-1 ring-black/5">
          <dt className="text-xs text-fg-muted">Available to withdraw</dt>
          <dd className="mt-1 text-lg font-semibold">
            <Money value={unlockedBalance} decimals={decimals} symbol={symbol} maxFraction={6} />
          </dd>
          <dd className="mt-0.5 text-[11px] text-fg-subtle">Positions past their duration</dd>
        </div>
      </dl>

      {error ? (
        <div className="mb-4">
          <Notice tone="danger">{error}</Notice>
        </div>
      ) : null}
      {success ? (
        <div className="mb-4">
          <Notice tone="success">
            {success}{' '}
            <Link href="/withdraw" className="font-medium underline">
              Go to Withdraw →
            </Link>
          </Notice>
        </div>
      ) : null}

      <Table
        pageSize={10}
        noun="positions"
        head={['Source', 'Amount', 'Rate', 'Duration', 'Unlocks on', 'Status', 'Withdrawal']}
        empty={
          positions.length ? null : (
            <EmptyState title="No compounding transfers yet">
              Once your Daily ROI or Matching bonus reaches 20 USDT, transfer it to Compounding above and it will appear here.
            </EmptyState>
          )
        }
      >
        {positions.map((p) => {
          const daysLeft = p.daysLeft;
          return (
            <tr key={p.subscriptionId}>
              <Td>{p.source === 'daily_roi' ? 'Daily ROI' : 'Matching bonus'}</Td>
              <Td className="font-medium">
                <Money value={p.amountBase} decimals={p.decimals} symbol={p.symbol} maxFraction={6} />
              </Td>
              <Td>{ppmToPercent(p.dailyRatePpm)}% / day</Td>
              <Td>{p.durationDays} days</Td>
              <Td className="text-fg-muted">{fmtDate(p.unlockAtIso)}</Td>
              <Td>
                {p.withdrawn ? (
                  <Badge tone="success">Withdrawn</Badge>
                ) : p.unlocked ? (
                  <Badge tone="success">Unlocked</Badge>
                ) : (
                  <Badge tone="warn">
                    <Clock size={11} className="mr-1 inline" aria-hidden />
                    {daysLeft}d left
                  </Badge>
                )}
              </Td>
              <Td>
                {p.withdrawn ? (
                  <Link href="/withdraw" className="text-xs font-medium text-accent hover:underline">
                    On Withdraw page →
                  </Link>
                ) : p.unlocked ? (
                  <Button
                    type="button"
                    variant="primary"
                    className="h-8 px-3 text-xs"
                    disabled={busyId !== null}
                    onClick={() => void withdrawPosition(p)}
                  >
                    <ArrowUpFromLine size={13} aria-hidden />
                    {busyId === p.subscriptionId ? 'Moving…' : 'Withdraw'}
                  </Button>
                ) : (
                  <Button type="button" variant="secondary" className="h-8 px-3 text-xs" disabled>
                    <Lock size={12} aria-hidden />
                    Locked ({daysLeft}d)
                  </Button>
                )}
              </Td>
            </tr>
          );
        })}
      </Table>
    </Card>
  );
}
