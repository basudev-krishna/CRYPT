import { describe, expect, it } from 'vitest';
import { buildNetwork, type NetworkMember } from '../../src/server/referrals/network';

const m = (code: string, parent: string | null, side: 'left' | 'right' | null, total = 0n, isAdmin = false): NetworkMember => ({
  userId: code,
  memberCode: code,
  name: null,
  username: null,
  isAdmin,
  parentUserId: parent,
  side,
  sponsorCode: null,
  totalFixed: total,
});

describe('buildNetwork', () => {
  it('builds one tree per unplaced member, administrators first, with whole-team counts and totals', () => {
    const forest = buildNetwork([
      m('EW-3', null, null, 5n),
      m('EW-1', null, null, 0n, true),
      m('EW-2', 'EW-1', 'left', 100n),
      m('EW-4', 'EW-1', 'left', 50n), // administrators hold several per side
      m('EW-5', 'EW-2', 'right', 10n),
    ]);
    expect(forest.map((r) => r.memberCode)).toEqual(['EW-1', 'EW-3']);
    const root = forest[0]!;
    expect(root.left.map((n) => n.memberCode)).toEqual(['EW-2', 'EW-4']);
    expect([root.leftCount, root.rightCount, root.height]).toEqual([3, 0, 2]);
    expect(root.teamTotalFixed).toBe(160n);
    expect(root.left[0]!.rightCount).toBe(1);
  });

  it('treats a member whose parent is missing as a root and never visits a node twice', () => {
    const forest = buildNetwork([m('EW-1', 'EW-9', 'left'), m('EW-2', 'EW-1', 'right')]);
    expect(forest).toHaveLength(1);
    expect(forest[0]!.rightCount).toBe(1);
  });
});
