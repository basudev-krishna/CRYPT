import type { Metadata } from 'next';
import Link from 'next/link';
import { pageUser } from '@/server/http/auth';
import { webDb } from '@/server/db';
import { memberProgramOverview } from '@/server/referrals/program';
import { rankProgress, usdFixed } from '@/server/referrals/program-math';
import { Badge, Card, CardHeader, EmptyState, Mono, Table, Td } from '@/components/ui/primitives';
import { Money } from '@/components/ui/money';
import { Stat } from '@/components/app/stat';
import { Progress, RewardsHeader, Usd } from '@/components/app/rewards-parts';
import { dateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Rank' };

/** Illustrative per-day income ranges published in d.pdf (Page 12). */
const DAILY_INCOME_BY_RANK: Record<string, string> = {
  E1: '$2 to $3',
  E2: '$10 to $20',
  E3: '$50 to $70',
  E4: '$100 to $200',
  E5: '$300 to $400',
  E6: '$500 to $700',
  E7: '$800 to $1,000',
  Prince: '$1,300 to $1,500',
  King: '$2,000 to $2,500',
  Emperor: '$4,000 to $6,000',
};

const RANK_REWARD_STATUS = {
  pending: { tone: 'success', label: 'Added to balance' },
  approved: { tone: 'success', label: 'Added to balance' },
  posted: { tone: 'success', label: 'Paid to available' },
  rejected: { tone: 'danger', label: 'Rejected' },
  cancelled: { tone: 'danger', label: 'Cancelled' },
} as const;

export default async function RankPage() {
  const user = await pageUser();
  const o = await memberProgramOverview(webDb(), user.id);
  const { program, volumes: v } = o;
  const progress = rankProgress(v, o.highestRankOrder, program.ranks.levels);
  const achieved = new Map(o.history.map((h) => [h.rank_code, h.achieved_at]));
  const rewards = o.rewards.filter((r) => r.kind !== 'matching');
  return (
    <>
      <RewardsHeader title="Rank" />

      <div className="grid gap-6 md:grid-cols-3">
        <Stat label="Current rank" value={progress.current ?? '—'} emphasis={progress.current !== null} sub={progress.next ? `Next: ${progress.next.code}` : 'Top rank reached'} />
        <Stat label="Ranks reached" value={achieved.size} sub={`of ${program.ranks.levels.length} · ${program.ranks.rewards_enabled ? 'Rank rewards active' : 'Rank rewards off'}`} />
        <Stat label="Self investment" value={<Usd value={v.self} />} sub="Your own deposits, on the platform and handed to the team" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Next rank" subtitle={progress.next ? `${progress.next.code}: bonus ${progress.next.bonus} USD` : 'You hold the top rank.'} />
          {progress.next ? (
            <div className="space-y-4">
              {(
                [
                  ['Left team', v.left, progress.next.left, progress.leftBps],
                  ['Right team', v.right, progress.next.right, progress.rightBps],
                  ['Self investment', v.self, progress.next.self, progress.selfBps],
                ] as const
              ).map(([label, have, need, bps]) => (
                <div key={label}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{label}</span>
                    <span className="text-fg-muted">
                      <Usd value={have} /> of <Usd value={usdFixed(need)} />
                    </span>
                  </div>
                  <Progress bps={bps} label={label} />
                </div>
              ))}
            </div>
          ) : null}
        </Card>

        <Card>
          <CardHeader title="Your position" subtitle="Who referred you and where you sit in the team are recorded separately. Only an administrator can correct a position." />
          {o.placement ? (
            <p className="text-sm">
              You are in the <strong className="capitalize">{o.placement.side}</strong> team under <Mono>{o.placement.parent_code}</Mono>, since {dateTime(o.placement.placed_at)}.
            </p>
          ) : (
            <EmptyState title="No team position yet">Members who join without a referral id are placed by the administrator.</EmptyState>
          )}
          <p className="mt-4 text-sm">
            <Link className="text-accent hover:underline" href="/referrals">Your referral link and team tree →</Link>
          </p>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Ranks" subtitle="Ranks update automatically when your left team, right team, and self investment meet each tier and are kept permanently." />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
          {program.ranks.levels.map((r) => {
            const at = achieved.get(r.code);
            const dailyIncome = DAILY_INCOME_BY_RANK[r.code];
            return (
              <li key={r.code} className={`rounded-2xl p-4 ring-1 ${at ? 'bg-gain/[0.06] ring-gain/30' : 'bg-surface-3/50 ring-black/5'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-lg">{r.code}</span>
                  {at ? <Badge tone="success" title={dateTime(at)}>Reached</Badge> : null}
                </div>
                <dl className="mt-3 space-y-1.5 text-sm">
                  {(
                    [
                      ['Left team', r.left],
                      ['Right team', r.right],
                      ['Self investment', r.self],
                      ['Bonus', r.bonus],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label} className="flex items-baseline justify-between gap-3">
                      <dt className="text-fg-muted">{label}</dt>
                      <dd className="font-medium"><Usd value={usdFixed(value)} /></dd>
                    </div>
                  ))}
                  {dailyIncome ? (
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-fg-muted">Per day income</dt>
                      <dd className="font-medium">{dailyIncome}</dd>
                    </div>
                  ) : null}
                </dl>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="mt-6">
        <CardHeader title={`Rank rewards (${rewards.length})`} subtitle="Automatically added to your balance and transaction history when each rank is reached." />
        <Table pageSize={10} noun="rewards" head={['Recorded', 'Rank', 'Amount', 'Status', 'Credited']} empty={rewards.length ? null : <EmptyState title="No rank rewards yet" />}>
          {rewards.map((r) => {
            const st = RANK_REWARD_STATUS[r.status] ?? { tone: 'neutral' as const, label: r.status };
            return (
              <tr key={r.id}>
                <Td className="text-fg-muted">{dateTime(r.created_at)}</Td>
                <Td>Rank {r.rank_code}</Td>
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
