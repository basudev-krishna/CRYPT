import { describe, expect, it } from 'vitest';
import { buildCompoundingSeries, COMPOUNDING_TIERS, futureValue, projectTier, simpleValue } from '../../src/lib/compounding';

describe('compounding growth model (d.pdf page 11)', () => {
  it('defines all five published horizons and daily rate ranges', () => {
    expect(COMPOUNDING_TIERS.map((t) => [t.days, t.minDailyPct, t.maxDailyPct])).toEqual([
      [90, 0.1, 0.15],
      [180, 0.2, 0.25],
      [360, 0.3, 0.35],
      [700, 0.4, 0.5],
      [1000, 0.6, 0.8],
    ]);
  });

  it('calculates FV = PV (1 + r)^n and simple interest accurately', () => {
    // 1000 * (1 + 0.003)^360 ≈ 2940.12
    const fv = futureValue(1000, 0.3, 360);
    expect(fv).toBeCloseTo(1000 * Math.pow(1.003, 360), 6);
    expect(simpleValue(1000, 0.3, 360)).toBeCloseTo(2080, 6);
    expect(fv).toBeGreaterThan(simpleValue(1000, 0.3, 360));
  });

  it('projects min and max range for a tier and handles invalid inputs safely', () => {
    const p = projectTier(100, COMPOUNDING_TIERS[0]!);
    expect(p.minFv).toBeCloseTo(100 * Math.pow(1.001, 90), 6);
    expect(p.maxFv).toBeCloseTo(100 * Math.pow(1.0015, 90), 6);
    expect(p.minGain).toBeCloseTo(p.minFv - 100, 6);
    expect(futureValue(0, 0.5, 90)).toBe(0);
    expect(futureValue(-50, 0.5, 90)).toBe(0);
  });

  it('builds a monotonic series from day 0 to target days', () => {
    const pts = buildCompoundingSeries(500, 0.4, 700);
    expect(pts[0]).toEqual({ day: 0, compounded: 500, simple: 500 });
    expect(pts[pts.length - 1]!.day).toBe(700);
    expect(pts[pts.length - 1]!.compounded).toBeGreaterThan(pts[pts.length - 1]!.simple);
  });
});
