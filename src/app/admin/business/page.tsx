import type { Metadata } from 'next';
import Link from 'next/link';
import { Briefcase, Users, Wallet } from 'lucide-react';
import { webDb } from '@/server/db';
import { pageStaff } from '@/server/http/auth';
import { businessReport, totalBusiness } from '@/server/referrals/business';
import { Badge, Button, Card, CardHeader, EmptyState, Input, Mono, PageHeader, Table, Td } from '@/components/ui/primitives';
import { Usd } from '@/components/app/rewards-parts';
import { Stat } from '@/components/app/stat';

export const metadata: Metadata = { title: 'Business report' };
export const dynamic = 'force-dynamic';

const PAGE = 200;

/** Team deposits per member and leg. Information only: never a payout or rank basis. */
export default async function AdminBusinessPage({ searchParams }: { searchParams: Promise<{ q?: string; all?: string }> }) {
  await pageStaff();
  const { q, all } = await searchParams;
  const { rows, groupDeposits } = await businessReport(webDb());
  const query = q?.trim().toLowerCase().slice(0, 64) ?? '';
  const matched = query
    ? rows.filter((r) => [r.memberCode, r.name, r.username].some((v) => v?.toLowerCase().includes(query)))
    : rows;
  const shown = all ? matched : matched.slice(0, PAGE);
  const withTeam = rows.filter((r) => r.leftCount + r.rightCount > 0).length;

  return (
    <>
      <PageHeader
        title="Business report"
        description="Lifetime deposits of each member's left and right team (on-platform credits plus offline contributions, net of reversals). Used for matching qualification ($50 minimum) and rank rewards."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat icon={Wallet} label="Group deposits" value={<Usd value={groupDeposits} />} sub="Every member's own deposits" />
        <Stat icon={Users} label="Members" value={rows.length} sub={`${withTeam} with a team`} />
        <Stat icon={Briefcase} label="Status" value={<Badge tone="success">Active</Badge>} sub="Matching & rank basis" />
      </div>

      <Card className="mt-6">
        <CardHeader title={`Members (${matched.length})`} subtitle="Biggest total business first. Total business = left + right team; own deposits are listed separately." />
        <form className="mb-4 flex flex-wrap items-end gap-2">
          <label htmlFor="q" className="sr-only">Search</label>
          <Input id="q" name="q" defaultValue={query} placeholder="Member id, name or username" className="w-64" />
          <Button type="submit" variant="secondary" className="h-9 px-3 text-xs">Search</Button>
          {query ? <Link href="/admin/business" className="px-2 text-xs text-fg-muted hover:text-fg">Clear</Link> : null}
        </form>
        <Table pageSize={25} noun="members"
          head={['Member', 'Referred by', 'Position', 'Own deposits', 'Left team', 'Right team', 'Total business']}
          empty={shown.length ? null : <EmptyState title={query ? 'No matching members' : 'No members yet'} />}
        >
          {shown.map((r) => (
            <tr key={r.userId}>
              <Td>
                <Link href={`/admin/users/${r.userId}`} className="hover:underline"><Mono>{r.memberCode}</Mono></Link>
                <span className="block text-xs text-fg-muted">{r.name ?? (r.username ? `@${r.username}` : '')}</span>
              </Td>
              <Td>{r.sponsorCode ? <Mono>{r.sponsorCode}</Mono> : '—'}</Td>
              <Td className="text-fg-muted">{r.parentCode ? `${r.side} of ${r.parentCode}` : '—'}</Td>
              <Td><Usd value={r.own} /></Td>
              <Td><Usd value={r.left} /><span className="block text-xs text-fg-muted">{r.leftCount} {r.leftCount === 1 ? 'member' : 'members'}</span></Td>
              <Td><Usd value={r.right} /><span className="block text-xs text-fg-muted">{r.rightCount} {r.rightCount === 1 ? 'member' : 'members'}</span></Td>
              <Td className="font-semibold"><Usd value={totalBusiness(r)} /></Td>
            </tr>
          ))}
        </Table>
        {!all && matched.length > PAGE ? (
          <p className="mt-3 text-xs text-fg-muted">
            Showing {PAGE} of {matched.length}. <Link className="text-accent hover:underline" href={`/admin/business?all=1${query ? `&q=${encodeURIComponent(query)}` : ''}`}>Show all</Link>
          </p>
        ) : null}
      </Card>
    </>
  );
}
