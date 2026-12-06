import { describe, expect, it } from 'vitest';
import { parseUnits } from '../../src/lib/money';
import {
  compoundingUnlockDate,
  EarningsTransferError,
  normalizeCompoundingDuration,
  selectDiscreteItemsForTransfer,
} from '../../src/server/returns/transfers';

const u = (s: string) => parseUnits(s, 18);

describe('earnings transfer rules (20 USDT minimum)', () => {
  const items = [
    { id: '1', amount: u('8') },
    { id: '2', amount: u('7') },
    { id: '3', amount: u('10') },
    { id: '4', amount: u('5') },
  ];

  it('rejects transfers when total available balance is below 20 USDT', () => {
    expect(() => selectDiscreteItemsForTransfer(items.slice(0, 2), u('20'), null)).toThrow(EarningsTransferError);
    expect(() => selectDiscreteItemsForTransfer(items.slice(0, 2), u('20'), u('20'))).toThrow(/Minimum 20 USDT balance/);
  });

  it('rejects custom amounts below 20 USDT or above available balance', () => {
    expect(() => selectDiscreteItemsForTransfer(items, u('20'), u('19.99'))).toThrow(/Minimum transfer amount is 20 USDT/);
    expect(() => selectDiscreteItemsForTransfer(items, u('20'), u('30.01'))).toThrow(/exceeds/);
  });

  it('picks oldest-first discrete items covering the requested amount or full balance', () => {
    const partial = selectDiscreteItemsForTransfer(items, u('20'), u('20'));
    expect(partial.picked.map((x) => x.id)).toEqual(['1', '2', '3']);
    expect(partial.total).toBe(u('25'));

    const full = selectDiscreteItemsForTransfer(items, u('20'), null);
    expect(full.picked.map((x) => x.id)).toEqual(['1', '2', '3', '4']);
    expect(full.total).toBe(u('30'));
  });

  it('validates compounding durations and computes unlock dates', () => {
    expect(normalizeCompoundingDuration()).toBe(90);
    expect(normalizeCompoundingDuration(360)).toBe(360);
    expect(() => normalizeCompoundingDuration(45)).toThrow(EarningsTransferError);

    const start = new Date('2026-01-01T00:00:00.000Z');
    const unlock = compoundingUnlockDate(start, 90);
    expect(unlock.toISOString()).toBe('2026-04-01T00:00:00.000Z');
  });
});
