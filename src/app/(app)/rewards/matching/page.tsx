import type { Metadata } from 'next';
import { pageUser } from '@/server/http/auth';
import { webDb } from '@/server/db';
import { matchingTotals, memberProgramOverview } from '@/server/referrals/program';
import { getDashboard, getRewardIncome } from '@/server/queries/user';
import { memberHolding, MICRO_DECIMALS, microToBase } from '@/server/offchain/holdings';
import { memberReturns } from '@/server/returns/service';
import { usdFixed } from '@/server/referrals/program-math';
import { Badge, Card, CardHeader, EmptyState, Mono, Notice, Table, Td } from '@/components/ui/primitives';
import { Money } from '@/components/ui/money';
import { Stat } from '@/components/app/stat';
import { pct, Progress, RewardsHeader, share, Usd } from '@/components/app/rewards-parts';
import { dateTime } from '@/lib/format';
import { teamBusiness } from '@/server/referrals/business';
import { TotalBusinessCard } from '@/components/app/business-card';
import { earningsWithdrawalBalance } from '@/server/returns/transfers';
import { EarningsTransferSection } from '@/components/app/earnings-transfer-section';

export const metadata: Metadata = { title: 'Matching bonus' };

const MATCHING_STATUS = {
  pending: { tone: 'success', label: 'Added to balance' },
  approved: { tone: 'success', label: 'Added to balance' },
  posted: { tone: 'success', label: 'Paid to available' },
  rejected: { tone: 'danger', label: 'Rejected' },
  cancelled: { tone: 'danger', label: 'Cancelled' },
} as const;

export default async function MatchingPage() {
  const user = await pageUser();
  const db = webDb();
  const [o, d, holding, business, returns] = await Promise.all([
    memberProgramOverview(db, user.id),
    getDashboard(db, user.id),
    memberHolding(db, user.id),
    teamBusiness(db, [user.id]),
    memberReturns(db, user.id).catch((err: { code?: string }) => {
      if (err.code === '42P01' || err.code === '42703') return { subscriptions: [], accruals: [], totals: [] };
      throw err;
    }),
  ]);
  const [income, matching, earningsWd] = await Promise.all([
    d.token ? getRewardIncome(db, user.id, d.token.id) : Promise.resolve(0n),
    matchingTotals(db, user.id, d.token?.id),
    d.token ? earningsWithdrawalBalance(db, user.id, d.token.id).catch(() => 0n) : Promise.resolve(0n),
  ]);
  const dec = d.token?.decimals ?? 6;
  const sym = d.token?.symbol ?? 'USDT';
  const { program, volumes: v } = o;
  const held = holding && holding.balance > 0n ? microToBase(holding.balance, dec) : 0n;
  const rt = returns.totals.find((t) => Number(t.token_id) === d.token?.id) ?? returns.totals[0];
  const planPrincipal = rt ? BigInt(rt.principal) + BigInt(rt.offline_unheld) : 0n;
  const rewards = o.rewards.filter((r) => r.kind === 'matching');
  // Matching bonuses the administrator added by hand (held with them, not withdrawable).
  const manual = (holding?.entries ?? []).filter((e) => e.category === 'matching_bonus');
  const manualTotal = manual.filter((e) => !e.reversed).reduce((s, e) => s + e.amountMicro, 0n);
  const matchingEarnedTotal = matching.total + microToBase(manualTotal, dec);
  const totalBalance = d.totalAccountValue + held + planPrincipal + earningsWd;
  const availableWithEarnings = d.available + earningsWd;
  const totalIncome = income + matching.open;
  return (
    <>
      <RewardsHeader title="Matching bonus" />

      {!program.matching.enabled ? (
        <div className="mb-6">
          <Notice tone="warn" title="Matching income is currently paused">
            New matching bonus generation is paused for now. Any existing matching balance stays safe and can still be transferred to compounding or withdrawal once it reaches 20 USDT.
          </Notice>
        </div>
      ) : null}

      <div className="grid gap-6 md:grid-cols-3">
        <Stat label="Left team" value={v.leftCount} sub={<>Volume <Usd value={v.left} /></>} />
        <Stat label="Right team" value={v.rightCount} sub={<>Volume <Usd value={v.right} /></>} />
        <Stat
          label="Matching bonus earned"
          value={<Money value={matchingEarnedTotal} decimals={dec} symbol={sym} maxFraction={6} />}
          sub="Automatically added to your balance"
        />
      </div>

      <TotalBusinessCard className="mt-6" business={business.get(user.id) ?? { left: 0n, right: 0n, own: 0n, leftCount: 0, rightCount: 0 }} />

      <EarningsTransferSection
        className="mt-6"
        symbol={sym}
        decimals={dec}
        dailyRoiPayableBase="0"
        matchingBonusBase={matching.open.toString()}
        earningsWithdrawableBase={earningsWd.toString()}
        showDailyRoi={false}
      />

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            title="Minimum matching amount"
            subtitle="A threshold on each side's team business volume before matching earns on your downline."
          />
          <dl className="mb-5 grid gap-3 sm:grid-cols-3">
            {(
              [
                ['Total balance', totalBalance, held > 0n ? 'Main balance (excludes ROI & matching)' : 'Main balance (excludes ROI & matching)'],
                ['Total income', totalIncome, 'All rewards & matching earned'],
                ['Available to withdraw', availableWithEarnings, 'Ready to withdraw now'],
              ] as const
            ).map(([label, amount, hint]) => (
              <div key={label} className="rounded-xl bg-surface-3/60 p-3 ring-1 ring-black/5">
                <dt className="text-xs text-fg-muted">{label}</dt>
                <dd className="mt-1 text-base font-semibold">
                  <Money value={amount} decimals={dec} symbol={sym} maxFraction={6} />
                </dd>
                <dd className="mt-0.5 text-[11px] text-fg-subtle">{hint}</dd>
              </div>
            ))}
          </dl>
          {(['left', 'right'] as const).map((side) => {
            const have = v[side];
            const need = side === 'left' ? program.matching.min_left : program.matching.min_right;
            return (
              <div key={side} className="mb-4">
                <div className="mb-1 flex justify-between text-sm">
                  <span className="capitalize">{side} team</span>
                  <span className="text-fg-muted">
                    <Usd value={have} /> of <Usd value={usdFixed(need)} />
                  </span>
                </div>
                <Progress bps={share(have, need)} label={`${side} team minimum`} />
              </div>
            );
          })}
          {o.eligibility.eligible ? (
            <Badge tone="success">Eligible for matching</Badge>
          ) : (
            <div>
              <Badge tone="warn">Not eligible yet</Badge>
              <ul className="mt-2 list-disc pl-5 text-xs text-fg-muted">
                {o.eligibility.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Matching levels"
            subtitle={`A share of operator-funded earnings by your ${program.matching.tree === 'sponsor' ? 'referral line' : 'team line'}, down ${program.matching.levels.length} levels.${program.matching.min_rank ? ` Requires rank ${program.matching.min_rank}.` : ''}`}
          />
          <Table head={['Level', 'Rate']}>
            {program.matching.levels.map((l) => (
              <tr key={l.level}>
                <Td>Level {l.level}</Td>
                <Td>{pct(l.rate_bps)}</Td>
              </tr>
            ))}
          </Table>
          <p className="mt-3 text-xs text-fg-muted">
            Status: {program.matching.enabled ? <Badge tone="success">Paying</Badge> : <Badge tone="warn">Paused</Badge>}
          </p>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title={`Matching bonus added by the administrator (${manual.length})`} subtitle="Part of the balance you hold with the administrator; see Off-platform for the full record." />
        <Table pageSize={10} noun="entries" head={['Date', 'Amount', 'Reason']} empty={manual.length ? null : <EmptyState title="None yet" />}>
          {manual.map((e) => (
            <tr key={e.id}>
              <Td className="text-fg-muted">{e.occurredOn}</Td>
              <Td><Money value={e.amountMicro} decimals={MICRO_DECIMALS} symbol="USDT" /></Td>
              <Td>
                {e.reason}
                {e.reversed ? <span className="block text-xs text-loss">Reversed</span> : null}
              </Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card className="mt-6">
        <CardHeader
          title={`Matching rewards (${matching.count})`}
          subtitle={
            program.matching.enabled
              ? "Automatically calculated from your team's earnings and added to your balance and transaction history without needing to claim."
              : 'New matching rewards are currently paused. Previously recorded rewards remain in your history below.'
          }
        />
        <Table pageSize={10} noun="rewards" head={['Recorded', 'Level', 'From', 'Amount', 'Status', 'Credited']} empty={rewards.length ? null : <EmptyState title="No matching rewards yet" />}>
          {rewards.map((r) => {
            const st = MATCHING_STATUS[r.status] ?? { tone: 'neutral' as const, label: r.status };
            return (
              <tr key={r.id}>
                <Td className="text-fg-muted">{dateTime(r.created_at)}</Td>
                <Td>Level {r.level} ({pct(r.rate_bps ?? 0)})</Td>
                <Td>{r.source_code ? <Mono>{r.source_code}</Mono> : '—'}</Td>
                <Td><Money value={r.amount_base} decimals={Number(r.decimals)} symbol={r.symbol} maxFraction={6} /></Td>
                <Td><Badge tone={st.tone}>{st.label}</Badge></Td>
                <Td className="text-fg-muted">{dateTime(r.posted_at ?? r.created_at)}</Td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </>
  );
}
