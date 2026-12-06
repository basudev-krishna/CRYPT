'use client';

import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { TrendingUp } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { buildCompoundingSeries, COMPOUNDING_TIERS, futureValue, simpleValue } from '@/lib/compounding';
import { Badge, Card, CardHeader } from '@/components/ui/primitives';

const fmtUsd = (v: number) =>
  new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(v) ? v : 0);

interface Props {
  compoundingBalanceUsd: number;
  fallbackPrincipalUsd: number;
  symbol: string;
}

export function CompoundingChart({ compoundingBalanceUsd, fallbackPrincipalUsd, symbol }: Props) {
  const [selectedDays, setSelectedDays] = useState<number>(360);
  const tier = COMPOUNDING_TIERS.find((t) => t.days === selectedDays) ?? COMPOUNDING_TIERS[2]!;
  const hasCompounding = compoundingBalanceUsd > 0;
  const pv = hasCompounding ? compoundingBalanceUsd : fallbackPrincipalUsd > 0 ? fallbackPrincipalUsd : 100;
  const ratePct = tier.minDailyPct;

  const series = useMemo(() => buildCompoundingSeries(pv, ratePct, selectedDays, 24), [pv, ratePct, selectedDays]);
  const fv = futureValue(pv, ratePct, selectedDays);
  const simple = simpleValue(pv, ratePct, selectedDays);
  const gain = Math.max(0, fv - pv);
  const bonus = Math.max(0, fv - simple);

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <TrendingUp size={16} className="text-accent" aria-hidden />
            Compounding growth curve ({selectedDays} days)
          </span>
        }
        subtitle={
          hasCompounding
            ? `Projected compounding growth on your active compounding balance of ${fmtUsd(pv)} ${symbol} at ${ratePct.toFixed(2)}%/day`
            : `Sample growth curve for ${fmtUsd(pv)} ${symbol} at ${ratePct.toFixed(2)}%/day — transfer Daily ROI or Matching bonus below to grow your compounding balance.`
        }
        action={
          <div role="tablist" aria-label="Compounding horizon" className="inline-flex flex-wrap rounded-full bg-surface-3 p-1">
            {COMPOUNDING_TIERS.map((t) => (
              <button
                key={t.days}
                type="button"
                role="tab"
                aria-selected={t.days === selectedDays}
                onClick={() => setSelectedDays(t.days)}
                className={clsx(
                  'rounded-full px-3 py-1 text-xs font-medium transition-all',
                  t.days === selectedDays ? 'bg-white text-fg shadow-sm' : 'text-fg-muted hover:text-fg',
                )}
              >
                {t.days}d
              </button>
            ))}
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
        <Badge tone={hasCompounding ? 'success' : 'neutral'}>
          {hasCompounding ? `Active PV: ${fmtUsd(pv)} ${symbol}` : `Baseline PV: ${fmtUsd(pv)} ${symbol}`}
        </Badge>
        <span className="text-fg-muted">
          Projected FV ({selectedDays}d): <strong className="num text-fg">{fmtUsd(fv)} {symbol}</strong>
        </span>
        <span className="text-fg-muted">
          Gain: <strong className="num text-gain">+{fmtUsd(gain)} {symbol}</strong>
        </span>
        <span className="text-fg-muted">
          Compounding boost vs simple: <strong className="num text-accent">+{fmtUsd(bonus)} {symbol}</strong>
        </span>
      </div>

      <figure aria-label="Compounding growth chart" className="h-72 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
            <defs>
              <linearGradient id="compGrowthFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7342e2" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#7342e2" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#ece8e1" vertical={false} />
            <XAxis dataKey="day" tickFormatter={(d) => `D${d}`} stroke="#7d8996" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis
              stroke="#7d8996"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              width={68}
              tickFormatter={(v) => `$${Math.round(Number(v)).toLocaleString('en-US')}`}
            />
            <Tooltip
              contentStyle={{
                background: '#ffffff',
                border: '1px solid #e4e0d8',
                borderRadius: 14,
                fontSize: 12,
                boxShadow: '0 12px 32px -12px rgba(25,40,55,0.25)',
                padding: '8px 12px',
              }}
              labelFormatter={(d) => `Day ${d}`}
              formatter={(value, name) => [`${fmtUsd(Number(value))} ${symbol}`, name === 'compounded' ? 'Compounded FV' : 'Simple return']}
            />
            <Area type="monotone" dataKey="compounded" stroke="#7342e2" strokeWidth={2.5} fill="url(#compGrowthFill)" />
            <Area type="monotone" dataKey="simple" stroke="#1f9e89" strokeWidth={1.75} strokeDasharray="4 4" fillOpacity={0} />
          </AreaChart>
        </ResponsiveContainer>
      </figure>
    </Card>
  );
}
