import type { Metadata } from 'next';
import { pageUser } from '@/server/http/auth';
import { webDb } from '@/server/db';
import { listPlans, memberReturns } from '@/server/returns/service';
import { earningsWithdrawalBalance } from '@/server/returns/transfers';
import { getDashboard } from '@/server/queries/user';
import { EarningsTransferSection } from '@/components/app/earnings-transfer-section';
import { ppmToPercent } from '@/server/returns/math';
import { Badge, ButtonLink, Card, CardHeader, EmptyState, PageHeader, Table, Td } from '@/components/ui/primitives';
import { Money, fmt } from '@/components/ui/money';
import { Stat } from '@/components/app/stat';
import { ActionButton } from '@/components/app/actions';
import { dateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Daily returns' };
export const dynamic = 'force-dynamic';

const SUBSCRIPTION_STATUS: Record<string, { tone: 'neutral' | 'info' | 'success' | 'warn' | 'danger'; label: string }> = {
  pending: { tone: 'info', label: 'Opening' },
  active: { tone: 'success', label: 'Active' },
  redeem_requested: { tone: 'info', label: 'Principal being returned' },
  redeemed: { tone: 'neutral', label: 'Principal returned' },
  failed: { tone: 'danger', label: 'Not opened' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
};

export default async function ReturnsPage() {
  const user = await pageUser();
  const db = webDb();
  const [mine, plans, dash] = await Promise.all([
    memberReturns(db, user.id),
    listPlans(db, { offeredOnly: true }),
    getDashboard(db, user.id),
  ]);
  const t = mine.totals[0];
  const tokenId = t ? Number(t.token_id) : dash.token?.id;
  const earningsWd = tokenId ? await earningsWithdrawalBalance(db, user.id, tokenId).catch(() => 0n) : 0n;
  const dec = t ? Number(t.decimals) : dash.token?.decimals ?? 6;
  const sym = t?.symbol ?? dash.token?.symbol ?? 'USDT';

  return (
    <>
      <PageHeader
        title="Daily returns"
        actions={<ButtonLink href="/compounding" variant="secondary">Compounding →</ButtonLink>}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Stat
          label="Principal"
          value={t ? <Money value={BigInt(t.principal) + BigInt(t.offline_principal)} decimals={Number(t.decimals)} symbol={t.symbol} /> : '—'}
          emphasis
          sub={t && BigInt(t.offline_principal) > 0n ? `Includes ${fmt(t.offline_principal, Number(t.decimals))} handed to the team offline` : undefined}
        />
        <Stat label="Daily return" value={t ? <Money value={t.daily} decimals={Number(t.decimals)} symbol={t.symbol} maxFraction={4} /> : '—'} sub="Accrued each UTC day" />
      </div>

      <EarningsTransferSection
        className="mt-6"
        symbol={sym}
        decimals={dec}
        dailyRoiPayableBase={(t ? BigInt(t.payable) : 0n).toString()}
        dailyRoiAccruingBase={(t ? BigInt(t.accrued) : 0n).toString()}
        matchingBonusBase="0"
        earningsWithdrawableBase={earningsWd.toString()}
        showMatchingBonus={false}
      />

      <Card className="mt-6">
        <CardHeader title="Plans" subtitle="Terms are fixed when a plan is created and never edited. Your principal stays in the group wallet." />
        {plans.length === 0 ? (
          <EmptyState title="No plan is open">An administrator has not opened a plan yet.</EmptyState>
        ) : (
          <div className="space-y-5">
            {plans.map((p) => (
              <div key={p.id} className="rounded-2xl bg-surface-3/50 p-4 ring-1 ring-black/5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-heading text-lg">{p.name}</span>
                  <span className="text-sm text-fg-muted">Terms ref. {p.terms_reference}</span>
                </div>
                <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-5">
                  {(
                    [
                      ['Daily rate', `${ppmToPercent(p.daily_rate_ppm)}% of principal`],
                      ['Term', p.term_days ? `${p.term_days} days` : 'No fixed term'],
                      ['Due', p.payable_after_days === 0 ? 'Day after it is earned' : `${p.payable_after_days} days after it is earned`],
                      ['Principal lock', `${p.principal_lock_days} days`],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-fg-muted">{label}</dt>
                      <dd className="font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-sm text-fg-muted">
                  {p.auto_enroll
                    ? `Nothing to do: every deposit of ${fmt(p.min_principal_base, Number(p.decimals))} ${p.symbol} or more is enrolled automatically and earns daily.`
                    : 'Deposits are enrolled by the team; there is nothing to do here.'}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader title={`Your subscriptions (${mine.subscriptions.length})`} />
        <Table pageSize={10} noun="subscriptions" head={['Requested', 'Plan', 'Principal', 'Rate', 'Accrual', 'Status', '']} empty={mine.subscriptions.length ? null : <EmptyState title="No subscriptions yet" />}>
          {mine.subscriptions.map((s) => {
            const st = SUBSCRIPTION_STATUS[s.status] ?? { tone: 'neutral' as const, label: s.status };
            return (
              <tr key={s.id}>
                <Td className="text-fg-muted">{dateTime(s.requested_at)}</Td>
                <Td>{s.plan_name}</Td>
                <Td><Money value={s.principal_base} decimals={Number(s.decimals)} symbol={s.symbol} /></Td>
                <Td>{ppmToPercent(s.daily_rate_ppm)}% / day</Td>
                <Td className="text-fg-muted">{s.accrual_start_date ? `from ${s.accrual_start_date}${s.accrual_end_date ? ` to ${s.accrual_end_date} (excl.)` : ''}` : '—'}</Td>
                <Td>
                  <Badge tone={st.tone} title={s.error ?? undefined}>{st.label}</Badge>
                  {s.funding === 'offline' ? <span className="ml-1"><Badge tone="neutral" title="Principal handed to the team offline; returned offline by the team">Offline</Badge></span> : null}
                </Td>
                <Td>
                  {s.status === 'pending' ? <ActionButton url={`/api/returns/${s.id}`} body={{ action: 'cancel' }} confirmText="Cancel this subscription request?">Cancel</ActionButton> : null}
                  {s.status === 'active' && s.funding === 'offline' ? <span className="text-xs text-fg-muted">The team returns this principal</span> : null}
                  {s.status === 'active' && s.funding === 'platform' ? (
                    s.unlocked ? (
                      <ActionButton url={`/api/returns/${s.id}`} body={{ action: 'redeem' }} confirmText="Request your principal back? Accrual stops today and the principal returns to your available balance.">
                        Return principal
                      </ActionButton>
                    ) : (
                      <span className="text-xs text-fg-muted">Locked until {dateTime(s.unlock_at)}</span>
                    )
                  ) : null}
                </Td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </>
  );
}
