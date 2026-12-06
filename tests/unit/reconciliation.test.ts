import { describe, expect, it } from 'vitest';
import { onchainMismatchOutcome } from '../../src/server/treasury/reconciliation';

describe('reconciliation onchain vs ledger handling', () => {
  it('blocks withdrawals on custodial or non-group discrepancies', () => {
    expect(
      onchainMismatchOutcome({
        discrepancy: -6475n,
        groupMode: false,
        hasManualTreasuryWallet: true,
        hasCustodialTreasuryWallet: false,
      }),
    ).toEqual({ status: 'fail', blocking: true });

    expect(
      onchainMismatchOutcome({
        discrepancy: -6475n,
        groupMode: true,
        hasManualTreasuryWallet: false,
        hasCustodialTreasuryWallet: true,
      }),
    ).toEqual({ status: 'fail', blocking: true });
  });

  it('warns without blocking when GROUP_MODE only uses watch-only manual treasury wallets', () => {
    expect(
      onchainMismatchOutcome({
        discrepancy: -6475n,
        groupMode: true,
        hasManualTreasuryWallet: true,
        hasCustodialTreasuryWallet: false,
      }),
    ).toEqual({ status: 'warn', blocking: false });

    expect(
      onchainMismatchOutcome({
        discrepancy: 0n,
        groupMode: true,
        hasManualTreasuryWallet: true,
        hasCustodialTreasuryWallet: false,
      }),
    ).toEqual({ status: 'ok', blocking: false });
  });
});
