import { Badge, Card, CardHeader } from '@/components/ui/primitives';
import { Usd } from '@/components/app/rewards-parts';
import { totalBusiness, type TeamBusiness } from '@/server/referrals/business';

/**
 * Total business (team deposits), shown for information only. Labelled so no
 * one reads it as a payout or rank target: those use operator-funded earnings.
 */
export function TotalBusinessCard({ business, whose = 'your', className }: { business: TeamBusiness; whose?: 'your' | 'their'; className?: string }) {
  const cells = [
    ['Left team business', business.left, `${business.leftCount} ${business.leftCount === 1 ? 'member' : 'members'}`],
    ['Right team business', business.right, `${business.rightCount} ${business.rightCount === 1 ? 'member' : 'members'}`],
    ['Total business', totalBusiness(business), 'Left + right'],
    [whose === 'your' ? 'Your own deposits' : 'Own deposits', business.own, 'Lifetime, net of reversals'],
  ] as const;
  return (
    <Card className={className}>
      <CardHeader
        title="Total business"
        subtitle={`Lifetime deposits of ${whose} left and right team, including money handed to the team offline.`}
        action={<Badge tone="neutral">Information only</Badge>}
      />
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cells.map(([label, amount, hint]) => (
          <div key={label} className="rounded-xl bg-surface-3/60 p-3 ring-1 ring-black/5">
            <dt className="text-xs text-fg-muted">{label}</dt>
            <dd className="mt-1 text-base font-semibold">
              <Usd value={amount} />
            </dd>
            <dd className="mt-0.5 text-[11px] text-fg-subtle">{hint}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-fg-muted">
        This does not count toward matching, ranks or any reward, and no one is paid from it. Matching and rank volumes use operator-funded earnings only.
      </p>
    </Card>
  );
}
