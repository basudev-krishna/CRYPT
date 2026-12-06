/**
 * Compounding Growth model from d.pdf (Page 11):
 *   FV = PV (1 + r)^n
 * where PV = present value, r = daily return rate (decimal), n = number of days.
 */
export interface CompoundingTier {
  days: number;
  minDailyPct: number;
  maxDailyPct: number;
  rateRangeLabel: string;
  headline: string;
}

export const COMPOUNDING_TIERS: readonly CompoundingTier[] = [
  { days: 90, minDailyPct: 0.1, maxDailyPct: 0.15, rateRangeLabel: '0.1% – 0.15%', headline: 'Build a strong foundation.' },
  { days: 180, minDailyPct: 0.2, maxDailyPct: 0.25, rateRangeLabel: '0.2% – 0.25%', headline: 'Stay consistent and grow steadily.' },
  { days: 360, minDailyPct: 0.3, maxDailyPct: 0.35, rateRangeLabel: '0.3% – 0.35%', headline: 'Compounding starts to accelerate.' },
  { days: 700, minDailyPct: 0.4, maxDailyPct: 0.5, rateRangeLabel: '0.40% – 0.50%', headline: 'Significant long-term growth potential.' },
  { days: 1000, minDailyPct: 0.6, maxDailyPct: 0.8, rateRangeLabel: '0.60% – 0.80%', headline: 'Maximize potential with discipline.' },
];

/** Future value with daily compounding: FV = PV * (1 + r)^n. */
export function futureValue(pv: number, dailyRatePct: number, days: number): number {
  if (!Number.isFinite(pv) || pv <= 0 || !Number.isFinite(dailyRatePct) || dailyRatePct < 0 || !Number.isFinite(days) || days < 0) {
    return Math.max(0, Number.isFinite(pv) ? pv : 0);
  }
  const r = dailyRatePct / 100;
  return pv * Math.pow(1 + r, days);
}

/** Non-compounded (simple daily return) comparison: PV * (1 + r * n). */
export function simpleValue(pv: number, dailyRatePct: number, days: number): number {
  if (!Number.isFinite(pv) || pv <= 0 || !Number.isFinite(dailyRatePct) || dailyRatePct < 0 || !Number.isFinite(days) || days < 0) {
    return Math.max(0, Number.isFinite(pv) ? pv : 0);
  }
  const r = dailyRatePct / 100;
  return pv * (1 + r * days);
}

export interface TierProjection {
  minFv: number;
  maxFv: number;
  minGain: number;
  maxGain: number;
}

export function projectTier(pv: number, tier: CompoundingTier): TierProjection {
  const minFv = futureValue(pv, tier.minDailyPct, tier.days);
  const maxFv = futureValue(pv, tier.maxDailyPct, tier.days);
  return {
    minFv,
    maxFv,
    minGain: Math.max(0, minFv - pv),
    maxGain: Math.max(0, maxFv - pv),
  };
}

export interface CompoundingPoint {
  day: number;
  compounded: number;
  simple: number;
}

/** Sampled curve from day 0 to `days` for plotting compounded vs simple growth. */
export function buildCompoundingSeries(pv: number, dailyRatePct: number, days: number, steps = 24): CompoundingPoint[] {
  const totalDays = Math.max(1, Math.round(days));
  const count = Math.max(2, Math.min(steps, totalDays));
  const points: CompoundingPoint[] = [];
  for (let i = 0; i <= count; i++) {
    const day = Math.round((i * totalDays) / count);
    if (points.length && points[points.length - 1]!.day === day) continue;
    points.push({
      day,
      compounded: Number(futureValue(pv, dailyRatePct, day).toFixed(2)),
      simple: Number(simpleValue(pv, dailyRatePct, day).toFixed(2)),
    });
  }
  return points;
}
