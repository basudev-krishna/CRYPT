import type { Metadata } from 'next';
import Link from 'next/link';
import { pageUser } from '@/server/http/auth';
import { webDb } from '@/server/db';
import { getDashboard } from '@/server/queries/user';
import { memberHolding, microToBase } from '@/server/offchain/holdings';
import { memberReturns } from '@/server/returns/service';
import { matchingTotals } from '@/server/referrals/program';
import { compoundingSummary, earningsWithdrawalBalance } from '@/server/returns/transfers';
import { formatUnits } from '@/lib/money';
import { ButtonLink, Card, CardHeader, Notice, PageHeader } from '@/components/ui/primitives';
import { Money } from '@/components/ui/money';
import { Stat } from '@/components/app/stat';
import { CompoundingChart } from '@/components/app/compounding-chart';
import { CompoundingPositionsCard, type SerializedCompoundingPosition } from '@/components/app/compounding-positions-card';
import { EarningsTransferSection } from '@/components/app/earnings-transfer-section';

export const metadata: Metadata = { title: 'Compounding growth' };
export const dynamic = 'force-dynamic';

export default async function CompoundingPage() {
  const user = await pageUser();
  const db = webDb();
  const [d, offPlatform, returns, matching] = await Promise.all([
    getDashboard(db, user.id),
    memberHolding(db, user.id),
    memberReturns(db, user.id).catch((err: { code?: string }) => {
      if (err.code === '42P01' || err.code === '42703') return { subscriptions: [], accruals: [], totals: [] };
      throw err;
    }),
    matchingTotals(db, user.id, undefined, 'matching').catch(() => ({ open: 0n, posted: 0n, total: 0n, count: 0 })),
  ]);
  const [earningsWd, compounding] = await Promise.all([
    d.token ? earningsWithdrawalBalance(db, user.id, d.token.id).catch(() => 0n) : Promise.resolve(0n),
    compoundingSummary(db, user.id, d.token?.id).catch(() => ({
      positions: [],
      activeBalanceBase: 0n,
      unlockedBalanceBase: 0n,
      accruedTotalBase: 0n,
    })),
  ]);

  const dec = d.token?.decimals ?? 6;
  const sym = d.token?.symbol ?? 'USDT';
  const held = offPlatform && offPlatform.balance > 0n ? microToBase(offPlatform.balance, dec) : 0n;
  const rt = returns.totals.find((t) => Number(t.token_id) === d.token?.id) ?? returns.totals[0];
  const planPrincipal = rt ? BigInt(rt.principal) + BigInt(rt.offline_unheld) : 0n;
  const dailyRoiPayable = rt ? BigInt(rt.payable) : 0n;
  const dailyRoiAccruing = rt ? BigInt(rt.accrued) : 0n;
  const principalBase = held + planPrincipal + d.available + earningsWd;
  const totalBase = d.totalAccountValue + held + planPrincipal + earningsWd;
  const compoundingUsd = Number(formatUnits(compounding.activeBalanceBase, dec, { minFraction: 2, maxFraction: 2 }));
  const fallbackPrincipalUsd = Number(formatUnits(principalBase, dec, { minFraction: 2, maxFraction: 2 }));
  const serializedPositions: SerializedCompoundingPosition[] = compounding.positions.map((p) => ({
    subscriptionId: p.subscriptionId,
    source: p.source,
    planName: p.planName,
    dailyRatePpm: p.dailyRatePpm,
    amountBase: p.amountBase.toString(),
    accruedBase: p.accruedBase.toString(),
    symbol: p.symbol,
    decimals: p.decimals,
    durationDays: p.durationDays,
    startedAtIso: p.startedAt.toISOString(),
    unlockAtIso: p.unlockAt.toISOString(),
    daysLeft: p.daysLeft,
    unlocked: p.unlocked,
    withdrawn: p.withdrawn,
    status: p.status,
  }));

  return (
    <>
      <PageHeader
        eyebrow="Compounding growth"
        title="Compounding"
        description="Small steps today, bigger possibilities tomorrow. Explore how consistent daily compounding grows present value over 90 to 1,000 days."
        actions={
          <ButtonLink href="/returns" variant="secondary">
            Daily returns →
          </ButtonLink>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          emphasis
          label="Compounding balance"
          value={<Money value={compounding.activeBalanceBase} decimals={dec} symbol={sym} maxFraction={6} className="[&>span]:text-white/70" />}
          sub={
            compounding.accruedTotalBase > 0n
              ? `Accrued returns: ${formatUnits(compounding.accruedTotalBase, dec, { maxFraction: 4 })} ${sym}`
              : 'Transferred from Daily ROI & Matching bonus'
          }
        />
        <Stat
          label="Total account value"
          value={<Money value={totalBase} decimals={dec} symbol={sym} maxFraction={6} />}
          sub="Main balance (excludes un-transferred Daily ROI & Matching bonus)"
        />
        <Stat
          label="Future value formula"
          value="FV = PV (1 + r)^n"
          sub="PV present value · r daily rate · n number of days"
        />
      </div>

      <div className="mt-6">
        <CompoundingChart
          compoundingBalanceUsd={compoundingUsd}
          fallbackPrincipalUsd={fallbackPrincipalUsd}
          symbol={sym}
        />
      </div>

      <EarningsTransferSection
        className="mt-6"
        symbol={sym}
        decimals={dec}
        dailyRoiPayableBase={dailyRoiPayable.toString()}
        dailyRoiAccruingBase={dailyRoiAccruing.toString()}
        matchingBonusBase={matching.open.toString()}
        earningsWithdrawableBase={earningsWd.toString()}
      />

      <div className="mt-6">
        <CompoundingPositionsCard
          positions={serializedPositions}
          activeBalanceBase={compounding.activeBalanceBase.toString()}
          unlockedBalanceBase={compounding.unlockedBalanceBase.toString()}
          accruedTotalBase={compounding.accruedTotalBase.toString()}
          symbol={sym}
          decimals={dec}
        />
      </div>

      <Card className="mt-6">
        <CardHeader title="Formula reference" subtitle="Understanding the variables in FV = PV (1 + r)^n" />
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['FV', 'Future Value', 'Projected total value after n compounding days'],
            ['PV', 'Present Value', 'Starting principal amount (starts at $50 minimum)'],
            ['r', 'Daily Return Rate', 'Daily percentage rate expressed as a decimal (e.g. 0.33% = 0.0033)'],
            ['n', 'Number of Days', 'Compounding duration (90, 180, 360, 700, or 1,000 days)'],
          ].map(([symbol, term, desc]) => (
            <div key={symbol} className="rounded-xl bg-surface-3/60 p-3 ring-1 ring-black/5">
              <dt className="font-semibold text-accent">{symbol} — {term}</dt>
              <dd className="mt-1 text-xs leading-relaxed text-fg-muted">{desc}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4">
          <Notice tone="info">
            Compounding projections illustrate long-term growth under target daily rates from the EliteWhale overview. Your actual active plan accruals and terms appear on{' '}
            <Link href="/returns" className="font-medium text-accent hover:underline">
              Daily returns
            </Link>
            .
          </Notice>
        </div>
      </Card>
    </>
  );
}
