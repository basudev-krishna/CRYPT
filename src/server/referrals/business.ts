/**
 * Total business: what each member's left and right team have deposited.
 *
 * INFORMATION ONLY. Nothing here feeds matching eligibility, rank
 * qualification, reward amounts or any ledger entry: team volumes for the
 * program stay operator-funded earnings (`memberVolumes` in program.ts), so
 * no payout grows with recruits' deposits. Keep it that way: never import
 * this module from program.ts, rewards.ts, the worker or a policy check.
 */
import { many, type Db } from '../db-core';
import { parseBase } from '@/lib/money';
import { ownDepositsQuery } from './own-deposits';

export interface TeamBusiness {
  /** Lifetime deposits of the member's whole left / right team, and their own. 18-dp fixed USD. */
  left: bigint;
  right: bigint;
  own: bigint;
  leftCount: number;
  rightCount: number;
}

/** Left + right team business. */
export const totalBusiness = (b: Pick<TeamBusiness, 'left' | 'right'>): bigint => b.left + b.right;

/** Team business for `userIds`, or every member (null). Members with no team get zeros. */
export async function teamBusiness(db: Db, userIds: string[] | null): Promise<Map<string, TeamBusiness>> {
  const rows = await many<{ user_id: string; left_v: string; right_v: string; own_v: string; left_n: number; right_n: number }>(
    db,
    `with recursive closure(anc, side, node) as (
       select b.parent_user_id, b.side, b.user_id from public.binary_placements b
        where $1::uuid[] is null or b.parent_user_id = any($1::uuid[])
       union all
       select c.anc, c.side, b.user_id from closure c join public.binary_placements b on b.parent_user_id = c.node
     ),
     dep as (${await ownDepositsQuery(db)}),
     legs as (
       select c.anc,
              sum(coalesce(d.amt, 0)) filter (where c.side = 'left') as l, sum(coalesce(d.amt, 0)) filter (where c.side = 'right') as r,
              count(*) filter (where c.side = 'left') as ln, count(*) filter (where c.side = 'right') as rn
         from closure c left join dep d on d.user_id = c.node group by c.anc
     )
     select p.user_id, coalesce(legs.l, 0)::text as left_v, coalesce(legs.r, 0)::text as right_v, coalesce(dep.amt, 0)::text as own_v,
            coalesce(legs.ln, 0)::int as left_n, coalesce(legs.rn, 0)::int as right_n
       from public.user_profiles p left join legs on legs.anc = p.user_id left join dep on dep.user_id = p.user_id
      where $1::uuid[] is null or p.user_id = any($1::uuid[])`,
    [userIds],
  );
  return new Map(
    rows.map((r) => [
      r.user_id,
      { left: parseBase(r.left_v), right: parseBase(r.right_v), own: parseBase(r.own_v), leftCount: Number(r.left_n), rightCount: Number(r.right_n) },
    ]),
  );
}

export interface BusinessReportRow extends TeamBusiness {
  userId: string;
  memberCode: string;
  name: string | null;
  username: string | null;
  sponsorCode: string | null;
  parentCode: string | null;
  side: 'left' | 'right' | null;
}

/** Admin report: every member's team business, biggest total first. */
export async function businessReport(db: Db): Promise<{ rows: BusinessReportRow[]; groupDeposits: bigint }> {
  const [business, members] = await Promise.all([
    teamBusiness(db, null),
    many<{ user_id: string; member_code: string; display_name: string | null; username: string | null; sponsor_code: string | null; parent_code: string | null; side: 'left' | 'right' | null }>(
      db,
      `select p.user_id, p.member_code, p.display_name, p.username, s.member_code as sponsor_code, pp.member_code as parent_code, b.side
         from public.user_profiles p
         left join public.user_profiles s on s.user_id = p.sponsor_user_id
         left join public.binary_placements b on b.user_id = p.user_id
         left join public.user_profiles pp on pp.user_id = b.parent_user_id
        limit 20000`,
    ),
  ]);
  const zero: TeamBusiness = { left: 0n, right: 0n, own: 0n, leftCount: 0, rightCount: 0 };
  const rows = members.map((m) => ({
    userId: m.user_id,
    memberCode: m.member_code,
    name: m.display_name,
    username: m.username,
    sponsorCode: m.sponsor_code,
    parentCode: m.parent_code,
    side: m.side,
    ...(business.get(m.user_id) ?? zero),
  }));
  rows.sort((a, b) => {
    const d = totalBusiness(b) - totalBusiness(a);
    return d > 0n ? 1 : d < 0n ? -1 : a.memberCode.localeCompare(b.memberCode);
  });
  return { rows, groupDeposits: rows.reduce((s, r) => s + r.own, 0n) };
}
