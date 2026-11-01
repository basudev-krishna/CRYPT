/**
 * Administrator control of the referral network: sponsor corrections and
 * left/right team positions, plus the team tree read model.
 *
 * Positions are an organisational record the administrator maintains. Nothing
 * here computes or pays anything from team volume; any reward is a separate,
 * explicit bonus the administrator awards from the operator-funded referral
 * fund (see adjustments/manual.ts).
 *
 * The database refuses loops and taken positions; every change keeps the old
 * and new value, the reason and who made it (sponsor_changes,
 * placement_history, audit log).
 */
import { many, maybeOne, one, type Db } from '../db-core';
import { recordAudit, raiseRiskEvent, type Actor } from '../ops';
import { parseBase } from '@/lib/money';

export class NetworkError extends Error {
  override name = 'NetworkError';
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
  }
}

export type Side = 'left' | 'right';
const MIN_REASON = 10;

const requireReason = (reason: string) => {
  if (reason.trim().length < MIN_REASON) throw new NetworkError(`A reason of at least ${MIN_REASON} characters is required`, 'reason_required');
  return reason.trim();
};

async function memberByCode(db: Db, code: string): Promise<{ user_id: string; member_code: string }> {
  const m = await maybeOne<{ user_id: string; member_code: string }>(db, 'select user_id, member_code from public.user_profiles where member_code = $1', [
    code.trim().toUpperCase(),
  ]);
  if (!m) throw new NetworkError(`No member has the id ${code.trim().toUpperCase()}`, 'member_not_found');
  return m;
}

/** Map database rule violations (P0005) to a readable domain error. */
function rethrow(err: unknown): never {
  const e = err as { code?: string; message?: string; constraint?: string };
  if (e.code === 'P0005') throw new NetworkError(e.message ?? 'Not allowed', 'not_allowed');
  if (e.code === '23505' && e.constraint === 'one_child_per_side') throw new NetworkError('That side is already taken under this member', 'position_taken');
  throw err;
}

/** Change who referred a member (or clear it with null). Audited with old and new value. */
export async function correctSponsor(
  db: Db,
  args: { userId: string; sponsorMemberCode: string | null; reason: string; staffUserId: string; actor: Actor },
): Promise<void> {
  const reason = requireReason(args.reason);
  const before = await one<{ code: string | null }>(
    db,
    'select s.member_code as code from public.user_profiles p left join public.user_profiles s on s.user_id = p.sponsor_user_id where p.user_id = $1',
    [args.userId],
  );
  const sponsor = args.sponsorMemberCode ? await memberByCode(db, args.sponsorMemberCode) : null;
  try {
    await db.query('select private.admin_set_sponsor($1, $2, $3, $4)', [args.userId, sponsor?.user_id ?? null, reason, args.staffUserId]);
  } catch (err) {
    rethrow(err);
  }
  const details = { previousSponsor: before.code, newSponsor: sponsor?.member_code ?? null, reason };
  await recordAudit(db, args.actor, 'referral.sponsor_corrected', { type: 'user', id: args.userId }, details);
  // Referral rewards follow the sponsor link, so a change is worth an alert.
  await raiseRiskEvent(db, { userId: args.userId, kind: 'admin_sponsor_correction', severity: 'medium', subjectType: 'user', subjectId: args.userId, details });
}

/** Whether `userId` sits somewhere in `rootId`'s team (or is `rootId`). */
async function inTeamOf(db: Db, userId: string, rootId: string): Promise<boolean> {
  let cursor: string | null = userId;
  for (let steps = 0; cursor && steps < 10_000; steps++) {
    if (cursor === rootId) return true;
    const up: { parent_user_id: string } | null = await maybeOne<{ parent_user_id: string }>(db, 'select parent_user_id from public.binary_placements where user_id = $1', [cursor]);
    cursor = up?.parent_user_id ?? null;
  }
  return false;
}

/** The last member down `side`'s outer edge from `rootId` (the root itself if that side is free). */
async function isAdmin(db: Db, userId: string): Promise<boolean> {
  return Boolean(await maybeOne(db, "select 1 from public.staff_roles where user_id = $1 and role = 'admin'", [userId]));
}

async function outerEdge(db: Db, rootId: string, side: Side): Promise<string> {
  let cursor = rootId;
  for (let steps = 0; steps < 10_000; steps++) {
    // An administrator takes any number of members per side, so the edge stops there.
    if (await isAdmin(db, cursor)) return cursor;
    const child = await maybeOne<{ user_id: string }>(db, 'select user_id from public.binary_placements where parent_user_id = $1 and side = $2', [cursor, side]);
    if (!child) return cursor;
    cursor = child.user_id;
  }
  throw new NetworkError('Team tree too deep', 'not_allowed');
}

/**
 * Place a member (or move them, with their whole team) to the left or right of
 * any parent. If that spot is taken, the member there moves down (with their
 * team) to the end of the same side under the newly placed member, so the
 * administrator can put anyone anywhere. Under an administrator nothing is
 * displaced: they hold any number of members per side. Both moves are recorded.
 */
export async function setPlacement(
  db: Db,
  args: { userId: string; parentMemberCode: string; side: Side; reason: string; staffUserId: string; actor: Actor },
): Promise<void> {
  const reason = requireReason(args.reason);
  const parent = await memberByCode(db, args.parentMemberCode);
  if (parent.user_id === args.userId) throw new NetworkError('A member cannot be placed under themselves', 'not_allowed');
  // One tree edit at a time: moves read and rewrite several positions.
  await db.query("select pg_advisory_xact_lock(hashtext('binary_tree'))");
  const before = await maybeOne<{ parent_user_id: string; side: Side }>(db, 'select parent_user_id, side from public.binary_placements where user_id = $1 for update', [
    args.userId,
  ]);
  if (before && before.parent_user_id === parent.user_id && before.side === args.side) return;
  if (await inTeamOf(db, parent.user_id, args.userId)) throw new NetworkError('A member cannot be placed inside their own team', 'not_allowed');

  const occupant = (await isAdmin(db, parent.user_id))
    ? null
    : await maybeOne<{ user_id: string; member_code: string }>(
        db,
        `select b.user_id, p.member_code from public.binary_placements b join public.user_profiles p on p.user_id = b.user_id
          where b.parent_user_id = $1 and b.side = $2 for update of b`,
        [parent.user_id, args.side],
      );
  let displaced: { userId: string; memberCode: string; newParentId: string } | null = null;
  try {
    if (occupant) {
      if (await inTeamOf(db, args.userId, occupant.user_id)) {
        throw new NetworkError(`This member is inside ${occupant.member_code}'s team, who holds that spot. Move ${occupant.member_code} first.`, 'not_allowed');
      }
      // Free the spot first: the occupant goes to the end of the same side under the member being placed.
      const edge = await outerEdge(db, args.userId, args.side);
      await db.query('update public.binary_placements set parent_user_id = $2, side = $3, placed_by = $4, placed_at = now() where user_id = $1', [
        occupant.user_id,
        edge,
        args.side,
        args.staffUserId,
      ]);
      displaced = { userId: occupant.user_id, memberCode: occupant.member_code, newParentId: edge };
    }
    if (before) {
      await db.query('update public.binary_placements set parent_user_id = $2, side = $3, placed_by = $4, placed_at = now() where user_id = $1', [
        args.userId,
        parent.user_id,
        args.side,
        args.staffUserId,
      ]);
    } else {
      await db.query('insert into public.binary_placements (user_id, parent_user_id, side, placed_by) values ($1, $2, $3, $4)', [
        args.userId,
        parent.user_id,
        args.side,
        args.staffUserId,
      ]);
    }
  } catch (err) {
    rethrow(err);
  }
  const history = `insert into public.placement_history (user_id, old_parent_id, old_side, new_parent_id, new_side, reason, changed_by)
     values ($1, $2, $3, $4, $5, $6, $7)`;
  if (displaced) {
    await db.query(history, [displaced.userId, parent.user_id, args.side, displaced.newParentId, args.side, `Moved down to make room: ${reason}`, args.staffUserId]);
  }
  await db.query(history, [args.userId, before?.parent_user_id ?? null, before?.side ?? null, parent.user_id, args.side, reason, args.staffUserId]);
  await recordAudit(db, args.actor, before ? 'network.member_moved' : 'network.member_placed', { type: 'user', id: args.userId }, {
    previous: before ? { parentUserId: before.parent_user_id, side: before.side } : null,
    next: { parent: parent.member_code, side: args.side },
    displaced: displaced ? { member: displaced.memberCode, newParentUserId: displaced.newParentId, side: args.side } : null,
    reason,
  });
}

/** Take a member out of the tree. Their own team stays attached to them. */
export async function removePlacement(db: Db, args: { userId: string; reason: string; staffUserId: string; actor: Actor }): Promise<void> {
  const reason = requireReason(args.reason);
  const before = await maybeOne<{ parent_user_id: string; side: Side }>(db, 'delete from public.binary_placements where user_id = $1 returning parent_user_id, side', [
    args.userId,
  ]);
  if (!before) throw new NetworkError('This member has no position', 'not_placed');
  await db.query(
    `insert into public.placement_history (user_id, old_parent_id, old_side, new_parent_id, new_side, reason, changed_by)
     values ($1, $2, $3, null, null, $4, $5)`,
    [args.userId, before.parent_user_id, before.side, reason, args.staffUserId],
  );
  await recordAudit(db, args.actor, 'network.member_removed', { type: 'user', id: args.userId }, { previous: before, reason });
}

// -----------------------------------------------------------------------------
// Read models
// -----------------------------------------------------------------------------
export interface TreeNode {
  userId: string;
  memberCode: string;
  side: Side | null;
  /** Direct members on each side: at most one, except under an administrator. */
  left: TreeNode[];
  right: TreeNode[];
  /** Members in each side's whole team (not just direct children). */
  leftCount: number;
  rightCount: number;
  /** True when the tree goes deeper than was loaded. */
  truncated: boolean;
}

interface Row {
  user_id: string;
  parent_user_id: string | null;
  side: Side | null;
  member_code: string;
  depth: number;
}

/** Build a nested tree from flat rows (root first). Pure, so it is unit tested. */
export function buildTree(rows: Row[], maxDepth: number, counts: Map<string, number>): TreeNode | null {
  const root = rows.find((r) => r.depth === 0);
  if (!root) return null;
  const byParent = new Map<string, Row[]>();
  for (const r of rows) if (r.parent_user_id && r.depth > 0) byParent.set(r.parent_user_id, [...(byParent.get(r.parent_user_id) ?? []), r]);
  const make = (r: Row): TreeNode => {
    const kids = byParent.get(r.user_id) ?? [];
    const left = kids.filter((k) => k.side === 'left').sort((a, b) => a.member_code.localeCompare(b.member_code));
    const right = kids.filter((k) => k.side === 'right').sort((a, b) => a.member_code.localeCompare(b.member_code));
    const size = (ks: Row[]) => ks.reduce((n, k) => n + 1 + (counts.get(k.user_id) ?? 0), 0);
    return {
      userId: r.user_id,
      memberCode: r.member_code,
      side: r.depth === 0 ? null : r.side,
      left: left.map(make),
      right: right.map(make),
      leftCount: size(left),
      rightCount: size(right),
      truncated: r.depth >= maxDepth && (counts.get(r.user_id) ?? 0) > 0,
    };
  };
  return make(root);
}

/** The team under `rootUserId`, `maxDepth` levels deep, with whole-team counts per side. Member ids only. */
export async function teamTree(db: Db, rootUserId: string, maxDepth = 5): Promise<TreeNode | null> {
  const rows = await many<Row>(
    db,
    `with recursive t as (
       select p.user_id, null::uuid as parent_user_id, null::text as side, p.member_code, 0 as depth
         from public.user_profiles p where p.user_id = $1
       union all
       select b.user_id, b.parent_user_id, b.side, p.member_code, t.depth + 1
         from t join public.binary_placements b on b.parent_user_id = t.user_id
         join public.user_profiles p on p.user_id = b.user_id
        where t.depth < $2
     ) select * from t`,
    [rootUserId, maxDepth],
  );
  // Whole-team size below each loaded node (descendant count), regardless of depth limit.
  const counts = await many<{ user_id: string; n: number }>(
    db,
    `with recursive d as (
       select b.user_id as anc, b.user_id as node from public.binary_placements b
        where b.user_id = any($1::uuid[])
       union all
       select d.anc, c.user_id from d join public.binary_placements c on c.parent_user_id = d.node
     ) select anc as user_id, (count(*) - 1)::int as n from d group by anc`,
    [rows.map((r) => r.user_id)],
  );
  const map = new Map(counts.map((c) => [c.user_id, Number(c.n)]));
  // The root may be unplaced itself; count its team directly.
  if (!map.has(rootUserId)) {
    const n = await one<{ n: number }>(
      db,
      `with recursive d as (select user_id from public.binary_placements where parent_user_id = $1
         union all select c.user_id from d join public.binary_placements c on c.parent_user_id = d.user_id)
       select count(*)::int as n from d`,
      [rootUserId],
    );
    map.set(rootUserId, Number(n.n));
  }
  return buildTree(rows, maxDepth, map);
}

export async function placementOf(db: Db, userId: string) {
  return maybeOne<{ parent_code: string; side: Side; placed_at: Date }>(
    db,
    `select p.member_code as parent_code, b.side, b.placed_at
       from public.binary_placements b join public.user_profiles p on p.user_id = b.parent_user_id where b.user_id = $1`,
    [userId],
  );
}

export async function networkHistory(db: Db, userId: string) {
  return many<{ kind: 'sponsor' | 'placement'; at: Date; detail: string; reason: string }>(
    db,
    `select 'sponsor' as kind, c.changed_at as at,
            coalesce(o.member_code, 'none') || ' → ' || coalesce(n.member_code, 'none') as detail, c.reason
       from public.sponsor_changes c
       left join public.user_profiles o on o.user_id = c.old_sponsor_id
       left join public.user_profiles n on n.user_id = c.new_sponsor_id
      where c.user_id = $1
     union all
     select 'placement', h.changed_at,
            coalesce(o.member_code || ' ' || h.old_side, 'none') || ' → ' || coalesce(n.member_code || ' ' || h.new_side, 'removed'), h.reason
       from public.placement_history h
       left join public.user_profiles o on o.user_id = h.old_parent_id
       left join public.user_profiles n on n.user_id = h.new_parent_id
      where h.user_id = $1
     order by at desc limit 50`,
    [userId],
  );
}

// -----------------------------------------------------------------------------
// Whole-network view (admin)
// -----------------------------------------------------------------------------
export interface NetworkMember {
  userId: string;
  memberCode: string;
  name: string | null;
  username: string | null;
  isAdmin: boolean;
  parentUserId: string | null;
  side: Side | null;
  sponsorCode: string | null;
  /** What the member's total shows, in 18-dp fixed point: platform cash plus money the admin holds for them. */
  totalFixed: bigint;
}

export interface NetworkNode extends NetworkMember {
  left: NetworkNode[];
  right: NetworkNode[];
  /** Members in each side's whole team. */
  leftCount: number;
  rightCount: number;
  /** Sum of the whole team's totals below this member (18-dp fixed). */
  teamTotalFixed: bigint;
  /** Levels below this member (0 for a leaf). */
  height: number;
}

/**
 * Every member as a forest: one tree per member without a position (the
 * administrators, and anyone not yet placed), administrators first. Pure, so
 * it is unit tested; a cycle cannot occur (the database refuses loops), but a
 * node is still visited only once.
 */
export function buildNetwork(members: NetworkMember[]): NetworkNode[] {
  const byParent = new Map<string, NetworkMember[]>();
  const ids = new Set(members.map((m) => m.userId));
  for (const m of members) if (m.parentUserId && ids.has(m.parentUserId)) byParent.set(m.parentUserId, [...(byParent.get(m.parentUserId) ?? []), m]);
  const seen = new Set<string>();
  const make = (m: NetworkMember): NetworkNode => {
    seen.add(m.userId);
    const kids = (byParent.get(m.userId) ?? []).filter((k) => !seen.has(k.userId)).sort((a, b) => a.memberCode.localeCompare(b.memberCode));
    const left = kids.filter((k) => k.side === 'left').map(make);
    const right = kids.filter((k) => k.side === 'right').map(make);
    const size = (ns: NetworkNode[]) => ns.reduce((n, k) => n + 1 + k.leftCount + k.rightCount, 0);
    const sum = (ns: NetworkNode[]) => ns.reduce((s, k) => s + k.totalFixed + k.teamTotalFixed, 0n);
    return {
      ...m,
      left,
      right,
      leftCount: size(left),
      rightCount: size(right),
      teamTotalFixed: sum(left) + sum(right),
      height: Math.max(0, ...[...left, ...right].map((k) => k.height + 1)),
    };
  };
  const roots = members
    .filter((m) => !m.parentUserId || !ids.has(m.parentUserId))
    .sort((a, b) => Number(b.isAdmin) - Number(a.isAdmin) || a.memberCode.localeCompare(b.memberCode));
  return roots.map(make);
}

/** All members with their position, sponsor and total, for the admin network view. */
export async function networkMembers(db: Db): Promise<NetworkMember[]> {
  const rows = await many<{
    user_id: string;
    member_code: string;
    display_name: string | null;
    username: string | null;
    is_admin: boolean;
    parent_user_id: string | null;
    side: Side | null;
    sponsor_code: string | null;
    total_fixed: string;
  }>(
    db,
    `select p.user_id, p.member_code, p.display_name, p.username,
            exists (select 1 from public.staff_roles r where r.user_id = p.user_id and r.role = 'admin') as is_admin,
            b.parent_user_id, b.side, s.member_code as sponsor_code,
            (coalesce((select sum(bal.balance * (10::numeric ^ (18 - t.decimals)))
                         from public.ledger_accounts a join public.account_balances bal on bal.account_id = a.id
                         join public.supported_tokens t on t.id = a.token_id
                        where a.user_id = p.user_id and a.purpose = 'user_cash'), 0)
             + coalesce((select sum(o.amount_micro) * (10::numeric ^ 12)
                           from public.offchain_holders h join public.offchain_entries o on o.holder_id = h.id
                          where h.user_id = p.user_id), 0))::numeric(78,0)::text as total_fixed
       from public.user_profiles p
       left join public.binary_placements b on b.user_id = p.user_id
       left join public.user_profiles s on s.user_id = p.sponsor_user_id
      order by p.member_code
      limit 20000`,
  );
  return rows.map((r) => ({
    userId: r.user_id,
    memberCode: r.member_code,
    name: r.display_name,
    username: r.username,
    isAdmin: r.is_admin,
    parentUserId: r.parent_user_id,
    side: r.side,
    sponsorCode: r.sponsor_code,
    totalFixed: parseBase(r.total_fixed),
  }));
}
