import type { Metadata } from 'next';
import Link from 'next/link';
import { Network, UserX, Users, Wallet } from 'lucide-react';
import { webDb } from '@/server/db';
import { pageStaff } from '@/server/http/auth';
import { buildNetwork, networkMembers, type NetworkNode } from '@/server/referrals/network';
import { NetworkTree } from '@/components/admin/network-tree';
import { NetworkEditor } from '@/components/admin/network-editor';
import { can } from '@/server/permissions';
import { Button, Card, CardHeader, EmptyState, Input, PageHeader, Select } from '@/components/ui/primitives';
import { Money } from '@/components/ui/money';
import { Stat } from '@/components/app/stat';

export const metadata: Metadata = { title: 'Network' };
export const dynamic = 'force-dynamic';

function find(nodes: NetworkNode[], code: string): NetworkNode | null {
  for (const n of nodes) {
    if (n.memberCode === code) return n;
    const hit = find([...n.left, ...n.right], code);
    if (hit) return hit;
  }
  return null;
}

/** The whole referral network as a tree: every member, every level, with their totals. */
export default async function AdminNetworkPage({ searchParams }: { searchParams: Promise<{ focus?: string; open?: string }> }) {
  const staff = await pageStaff();
  const canEdit = can(staff.roles, 'network.manage');
  const { focus, open } = await searchParams;
  const members = await networkMembers(webDb());
  const forest = buildNetwork(members);
  const focusCode = focus?.trim().toUpperCase().slice(0, 16) ?? '';
  const focused = focusCode ? find(forest, focusCode) : null;
  const roots = focused ? [focused] : forest;
  const openDepth = Math.min(Math.max(Number.parseInt(open ?? '3', 10) || 3, 1), 50);

  const unplaced = forest.filter((r) => !r.isAdmin).length;
  const levels = forest.reduce((h, r) => Math.max(h, r.height), 0);
  const total = members.reduce((s, m) => s + m.totalFixed, 0n);

  return (
    <>
      <PageHeader title="Network" description="Every member in their left/right position, all levels. Move anyone anywhere right here: click Move (or drag a card), then Left / Right on the member they go under, or Make referrer. Click a member id to open their page." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Users} label="Members" value={members.length} />
        <Stat icon={Network} label="Levels" value={levels} sub="Deepest level below the top" />
        <Stat icon={UserX} label="Not placed" value={unplaced} sub={unplaced ? 'Shown as separate trees' : 'Everyone has a position'} />
        <Stat icon={Wallet} label="Network total" value={<Money value={total} decimals={18} symbol="USDT" />} sub="Sum of every member's total" />
      </div>

      <Card className="mt-6">
        <CardHeader
          title={focused ? `Team of ${focused.memberCode}` : 'Whole network'}
          subtitle={focused ? `${focused.leftCount} left · ${focused.rightCount} right` : `${forest.length} ${forest.length === 1 ? 'tree' : 'trees'}: administrators first, then members without a position`}
        />
        <form className="mb-4 flex flex-wrap items-end gap-2">
          <div>
            <label htmlFor="focus" className="sr-only">Member id</label>
            <Input id="focus" name="focus" defaultValue={focusCode} placeholder="Show one team: EW-000123" className="w-56" />
          </div>
          <div>
            <label htmlFor="open" className="sr-only">Levels open</label>
            <Select id="open" name="open" defaultValue={String(openDepth)}>
              {[2, 3, 5, 10, 50].map((n) => (
                <option key={n} value={n}>
                  {n === 50 ? 'Open all levels' : `Open ${n} levels`}
                </option>
              ))}
            </Select>
          </div>
          <Button type="submit" variant="secondary" className="h-9 px-3 text-xs">Show</Button>
          {focused ? (
            <Link href="/admin/network" className="px-2 text-xs text-fg-muted hover:text-fg">
              Whole network
            </Link>
          ) : null}
        </form>
        {focusCode && !focused ? <EmptyState title={`No member ${focusCode}`} /> : roots.length ? (canEdit ? <NetworkEditor><NetworkTree roots={roots} openDepth={openDepth} /></NetworkEditor> : <NetworkTree roots={roots} openDepth={openDepth} />) : <EmptyState title="No members yet" />}
      </Card>
    </>
  );
}
