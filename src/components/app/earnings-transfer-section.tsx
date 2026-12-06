'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRightLeft, Lock, TrendingUp, Users } from 'lucide-react';
import { apiPost, newIdempotencyKey } from '@/lib/api-client';
import { formatUnits, parseUnits } from '@/lib/money';
import { Badge, Button, Card, CardHeader, Input, Notice, Select } from '@/components/ui/primitives';
import { Money } from '@/components/ui/money';

export interface EarningsTransferSectionProps {
  symbol: string;
  decimals: number;
  dailyRoiPayableBase: string;
  dailyRoiAccruingBase?: string;
  matchingBonusBase: string;
  earningsWithdrawableBase?: string;
  minTransferUsd?: string;
  showDailyRoi?: boolean;
  showMatchingBonus?: boolean;
  className?: string;
}

type Source = 'daily_roi' | 'matching_bonus';
type Destination = 'compounding' | 'withdrawal';

interface BucketState {
  amount: string;
  durationDays: number;
  busy: Destination | null;
  error: string | null;
  success: string | null;
}

const DURATION_OPTIONS = [90, 180, 360, 700, 1000] as const;
const INITIAL_STATE: BucketState = { amount: '', durationDays: 90, busy: null, error: null, success: null };

export function EarningsTransferSection({
  symbol,
  decimals,
  dailyRoiPayableBase,
  dailyRoiAccruingBase = '0',
  matchingBonusBase,
  earningsWithdrawableBase = '0',
  minTransferUsd = '20',
  showDailyRoi = true,
  showMatchingBonus = true,
  className = '',
}: EarningsTransferSectionProps) {
  const router = useRouter();
  const [roiState, setRoiState] = useState<BucketState>(INITIAL_STATE);
  const [matchState, setMatchState] = useState<BucketState>(INITIAL_STATE);

  const minBase = parseUnits(minTransferUsd, decimals);
  const roiPayable = BigInt(dailyRoiPayableBase || '0');
  const roiAccruing = BigInt(dailyRoiAccruingBase || '0');
  const matchingBal = BigInt(matchingBonusBase || '0');
  const earningsWithdrawable = BigInt(earningsWithdrawableBase || '0');

  async function submit(source: Source, destination: Destination, balance: bigint) {
    const state = source === 'daily_roi' ? roiState : matchState;
    const setState = source === 'daily_roi' ? setRoiState : setMatchState;

    if (balance < minBase) {
      setState((s) => ({ ...s, error: `Minimum ${minTransferUsd} ${symbol} balance is required before transferring.` }));
      return;
    }

    const trimmed = state.amount.trim();
    if (trimmed) {
      try {
        const reqBase = parseUnits(trimmed, decimals);
        if (reqBase < minBase) {
          setState((s) => ({ ...s, error: `Minimum transfer amount is ${minTransferUsd} ${symbol}.` }));
          return;
        }
        if (reqBase > balance) {
          setState((s) => ({ ...s, error: 'Requested amount exceeds available balance.' }));
          return;
        }
      } catch {
        setState((s) => ({ ...s, error: 'Enter a valid numeric amount.' }));
        return;
      }
    }

    setState((s) => ({ ...s, busy: destination, error: null, success: null }));
    const res = await apiPost<{ amountBase: string; subscriptionId?: string }>(
      '/api/earnings/transfer',
      {
        source,
        destination,
        ...(trimmed ? { amount: trimmed } : {}),
        ...(destination === 'compounding' ? { durationDays: state.durationDays } : {}),
      },
      { idempotencyKey: newIdempotencyKey() },
    );

    if (!res.ok) {
      setState((s) => ({ ...s, busy: null, error: res.error ?? 'Transfer failed' }));
      return;
    }

    const moved = formatUnits(BigInt(res.data?.amountBase ?? balance.toString()), decimals, { maxFraction: 6 });
    const destLabel =
      destination === 'compounding'
        ? `Compounding (${state.durationDays}-day duration started)`
        : 'Withdrawal (ready on Withdraw page)';
    setState((s) => ({
      amount: '',
      durationDays: s.durationDays,
      busy: null,
      error: null,
      success: `Transferred ${moved} ${symbol} to ${destLabel}.`,
    }));
    router.refresh();
  }

  const buckets: Array<{
    source: Source;
    title: string;
    subtitle: string;
    icon: typeof TrendingUp;
    balance: bigint;
    extraHint?: string | null;
    state: BucketState;
    setState: React.Dispatch<React.SetStateAction<BucketState>>;
  }> = [];

  if (showDailyRoi) {
    buckets.push({
      source: 'daily_roi',
      title: 'Daily ROI balance',
      subtitle: 'Accrued daily returns kept separate from your main balance.',
      icon: TrendingUp,
      balance: roiPayable,
      extraHint: roiAccruing > 0n ? `${formatUnits(roiAccruing, decimals, { maxFraction: 6 })} ${symbol} accruing today (moves here after UTC settle)` : null,
      state: roiState,
      setState: setRoiState,
    });
  }

  if (showMatchingBonus) {
    buckets.push({
      source: 'matching_bonus',
      title: 'Matching bonus balance',
      subtitle: 'Team matching bonuses kept separate from your main balance.',
      icon: Users,
      balance: matchingBal,
      extraHint: null,
      state: matchState,
      setState: setMatchState,
    });
  }

  if (buckets.length === 0) return null;

  return (
    <section className={className} aria-label="Daily ROI and Matching bonus transfers">
      <Card>
        <CardHeader
          title={
            <span className="inline-flex items-center gap-2">
              Daily ROI &amp; Matching bonus
              <Badge tone="info">Min {minTransferUsd} {symbol}</Badge>
            </span>
          }
          subtitle={`Kept separate from your main balance. Once a balance reaches ${minTransferUsd} ${symbol}, transfer it to Compounding or Withdrawal.`}
          action={
            earningsWithdrawable > 0n ? (
              <Link
                href="/withdraw"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-gain/30 bg-gain/10 px-3 text-xs font-medium text-gain transition hover:bg-gain/15"
              >
                <span>Ready to withdraw: {formatUnits(earningsWithdrawable, decimals, { maxFraction: 4 })} {symbol}</span>
                <span aria-hidden>→</span>
              </Link>
            ) : null
          }
        />

        <div className={`grid gap-4 ${buckets.length > 1 ? 'md:grid-cols-2' : ''}`}>
          {buckets.map((b) => {
            const Icon = b.icon;
            const eligible = b.balance >= minBase;
            const pct = minBase > 0n ? Math.min(100, Number((b.balance * 100n) / minBase)) : 100;
            const remaining = eligible ? 0n : minBase - b.balance;
            const maxStr = formatUnits(b.balance, decimals, { maxFraction: decimals });

            return (
              <div key={b.source} className="flex flex-col justify-between rounded-2xl bg-surface-3/50 p-4 ring-1 ring-black/5 sm:p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
                        <Icon size={17} aria-hidden />
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-fg">{b.title}</h3>
                        <p className="text-xs text-fg-muted">{b.subtitle}</p>
                      </div>
                    </div>
                    {eligible ? (
                      <Badge tone="success">Unlocked</Badge>
                    ) : (
                      <Badge tone="warn">
                        <Lock size={11} className="mr-1 inline" aria-hidden />
                        Min {minTransferUsd} {symbol}
                      </Badge>
                    )}
                  </div>

                  <div className="mt-4">
                    <div className="text-2xl font-semibold tracking-tight text-fg">
                      <Money value={b.balance} decimals={decimals} symbol={symbol} maxFraction={6} />
                    </div>
                    {b.extraHint ? <p className="mt-1 text-xs text-fg-subtle">{b.extraHint}</p> : null}
                  </div>

                  {!eligible ? (
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px] text-fg-muted">
                        <span>Progress to {minTransferUsd} {symbol} minimum</span>
                        <span className="num">{formatUnits(remaining, decimals, { maxFraction: 2 })} {symbol} left</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-black/5">
                        <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 space-y-3 border-t border-line/70 pt-4">
                  <div className="flex items-center gap-2">
                    <Input
                      type="text"
                      inputMode="decimal"
                      aria-label={`${b.title} transfer amount`}
                      placeholder={`Amount (min ${minTransferUsd} ${symbol}, blank = all)`}
                      value={b.state.amount}
                      disabled={!eligible || b.state.busy !== null}
                      onChange={(e) => b.setState((s) => ({ ...s, amount: e.target.value, error: null, success: null }))}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-10 shrink-0 px-3 text-xs"
                      disabled={!eligible || b.state.busy !== null}
                      onClick={() => b.setState((s) => ({ ...s, amount: maxStr, error: null, success: null }))}
                    >
                      Max
                    </Button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label htmlFor={`cmp-dur-${b.source}`} className="text-fg-muted">
                      Compounding duration
                    </label>
                    <Select
                      id={`cmp-dur-${b.source}`}
                      className="h-8 w-36 text-xs"
                      value={String(b.state.durationDays)}
                      disabled={b.state.busy !== null}
                      onChange={(e) => b.setState((s) => ({ ...s, durationDays: Number(e.target.value), error: null, success: null }))}
                    >
                      {DURATION_OPTIONS.map((days) => (
                        <option key={days} value={days}>
                          {days.toLocaleString('en-US')} days
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      className="h-9 flex-1 px-3 text-xs"
                      disabled={!eligible || b.state.busy !== null}
                      onClick={() => void submit(b.source, 'compounding', b.balance)}
                    >
                      <ArrowRightLeft size={14} aria-hidden />
                      {b.state.busy === 'compounding' ? 'Transferring…' : 'Transfer to Compounding'}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      className="h-9 flex-1 px-3 text-xs"
                      disabled={!eligible || b.state.busy !== null}
                      onClick={() => void submit(b.source, 'withdrawal', b.balance)}
                    >
                      <ArrowRightLeft size={14} aria-hidden />
                      {b.state.busy === 'withdrawal' ? 'Transferring…' : 'Transfer to Withdrawal'}
                    </Button>
                  </div>

                  {b.state.error ? (
                    <Notice tone="danger">{b.state.error}</Notice>
                  ) : b.state.success ? (
                    <Notice tone="success">{b.state.success}</Notice>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </section>
  );
}
