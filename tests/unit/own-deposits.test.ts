import { describe, expect, it } from 'vitest';
import { ownDepositsSql } from '../../src/server/referrals/own-deposits';

describe('ownDepositsSql', () => {
  it('includes all non-reversed adjustment entries regardless of offchain_entry_purposes', () => {
    const withPurposes = ownDepositsSql(true);
    const withoutPurposes = ownDepositsSql(false);

    expect(withPurposes).toContain("o.kind = 'adjustment'");
    expect(withPurposes).not.toContain("p.purpose = 'correction' and o.amount_micro < 0");
    expect(withPurposes).toBe(withoutPurposes);
  });
});
