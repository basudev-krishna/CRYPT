'use client';

import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { Calendar, TrendingUp } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { buildCompoundingSeries, COMPOUNDING_TIERS, futureValue, projectTier, simpleValue } from '@/lib/compounding';
import { Badge, Card, CardHeader, Field, Input, Table, Td } from '@/components/ui/primitives';

const fmtUsd = (v: number) =>
  new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(v) ? v : 0);

interface Props {
  memberPrincipalUsd: number;
  symbol: string;
}

export function CompoundingCalculator({ memberPrincipalUsd, symbol }: Props) {
  const initialPv = memberPrincipalUsd >= 50 ? String(Math.round(memberPrincipalUsd)) : '1000';
  const [pvInput, setPvInput] = useState(initialPv);
  const [selectedDays, setSelectedDays] = useState<number>(360);
  const activeTier = COMPOUNDING_TIERS.find((t) => t.days === selectedDays) ?? COMPOUNDING_TIERS[2]!;
  const [ratePct, setRatePct] = useState<number>(activeTier.minDailyPct);

  const pv = useMemo(() => {
    const parsed = Number(pvInput.replace(/,/g, '').trim());
    return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 100_000_000) : 0;
  }, [pvInput]);

  const fv = futureValue(pv, ratePct, selectedDays);
  const simple = simpleValue(pv, ratePct, selectedDays);
  const gain = Math.max(0, fv - pv);
  const compoundingBonus = Math.max(0, fv - simple);
  const multiple = pv > 0 ? fv / pv : 1;
  const series = useMemo(() => buildCompoundingSeries(pv, ratePct, selectedDays, 24), [pv, ratePct, selectedDays]);

  function selectTier(days: number) {
    const tier = COMPOUNDING_TIERS.find((t) => t.days === days);
    setSelectedDays(days);
    if (tier) setRatePct(tier.minDailyPct);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Compounding tiers"
          subtitle="Select a horizon from the EliteWhale compounding model (d.pdf). Projected Future Value updates live for your Present Value (PV)."
          action={<Badge tone="info">FV = PV (1 + r)^n</Badge>}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {COMPOUNDING_TIERS.map((tier) => {
            const active = tier.days === selectedDays;
            const proj = projectTier(pv, tier);
            return (
              <button
                key={tier.days}
                type="button"
                onClick={() => selectTier(tier.days)}
                className={clsx(
                  'group flex flex-col justify-between rounded-2xl border p-4 text-left transition-all',
                  active
                    ? 'border-accent bg-accent/[0.06] shadow-[0_8px_24px_-12px_rgba(115,66,226,0.35)] ring-1 ring-accent/30'
                    : 'border-line bg-surface-2/60 hover:border-accent/40 hover:bg-white',
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-fg">
                      <Calendar size={14} className={active ? 'text-accent' : 'text-fg-muted'} aria-hidden />
                      {tier.days} Days
                    </span>
                    {active ? <Badge tone="success">Selected</Badge> : null}
                  </div>
                  <p className="mt-3 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">Daily return</p>
                  <p className="num mt-0.5 text-lg font-heading text-fg">{tier.rateRangeLabel}</p>
                  <p className="mt-2 text-xs leading-relaxed text-fg-muted">{tier.headline}</p>
                </div>
                <div className="mt-4 border-t border-line/70 pt-3">
                  <p className="text-[11px] text-fg-subtle">Projected FV ({symbol})</p>
                  <p className="num mt-0.5 text-xs font-semibold text-accent">
                    {fmtUsd(proj.minFv)} – {fmtUsd(proj.maxFv)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_1.45fr]">
        <Card>
          <CardHeader
            title="Compounding calculator"
            subtitle={`Simulating ${selectedDays} days using daily compounding FV = PV (1 + r)^n.`}
          />
          <div className="space-y-4">
            <Field label={`Present value (PV, ${symbol})`} htmlFor="comp-pv" hint="Minimum subscription starts at 50 USDT">
              <Input
                id="comp-pv"
                type="number"
                min={0}
                step="any"
                value={pvInput}
                onChange={(e) => setPvInput(e.target.value)}
                placeholder="1000"
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              {memberPrincipalUsd > 0 ? (
                <button
                  type="button"
                  onClick={() => setPvInput(memberPrincipalUsd.toFixed(2).replace(/\.00$/, ''))}
                  className="rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-medium text-accent transition hover:bg-accent hover:text-white"
                >
                  Use my principal ({fmtUsd(memberPrincipalUsd)})
                </button>
              ) : null}
              {[50, 500, 1000, 5000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPvInput(String(preset))}
                  className="rounded-full border border-line bg-surface-2 px-3 py-1 text-xs font-medium text-fg-muted transition hover:border-accent/40 hover:text-fg"
                >
                  ${preset.toLocaleString('en-US')}
                </button>
              ))}
            </div>

            <Field
              label={`Daily return rate (r): ${ratePct.toFixed(2)}%`}
              htmlFor="comp-rate"
              hint={`Selected ${activeTier.days}-day range: ${activeTier.rateRangeLabel}`}
            >
              <div className="space-y-2 pt-1">
                <input
                  id="comp-rate"
                  type="range"
                  min={0.1}
                  max={0.8}
                  step={0.01}
                  value={ratePct}
                  onChange={(e) => setRatePct(Number(e.target.value))}
                  className="w-full accent-[var(--color-accent)]"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setRatePct(activeTier.minDailyPct)}
                    className={clsx(
                      'rounded-full border px-2.5 py-1 text-xs transition',
                      Math.abs(ratePct - activeTier.minDailyPct) < 0.001
                        ? 'border-accent bg-accent/10 font-medium text-accent'
                        : 'border-line text-fg-muted hover:text-fg',
                    )}
                  >
                    Tier low ({activeTier.minDailyPct}%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRatePct(Number(((activeTier.minDailyPct + activeTier.maxDailyPct) / 2).toFixed(3)))}
                    className="rounded-full border border-line px-2.5 py-1 text-xs text-fg-muted transition hover:text-fg"
                  >
                    Mid ({((activeTier.minDailyPct + activeTier.maxDailyPct) / 2).toFixed(3).replace(/0$/, '')}%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRatePct(activeTier.maxDailyPct)}
                    className={clsx(
                      'rounded-full border px-2.5 py-1 text-xs transition',
                      Math.abs(ratePct - activeTier.maxDailyPct) < 0.001
                        ? 'border-accent bg-accent/10 font-medium text-accent'
                        : 'border-line text-fg-muted hover:text-fg',
                    )}
                  >
                    Tier high ({activeTier.maxDailyPct}%)
                  </button>
                </div>
              </div>
            </Field>

            <dl className="grid grid-cols-2 gap-3 pt-2">
              <div className="rounded-xl bg-gradient-to-br from-[#7342e2] to-[#9872f0] p-3.5 text-white">
                <dt className="text-[11px] uppercase tracking-wider text-white/80">Future value (FV)</dt>
                <dd className="num mt-1 text-xl font-heading">
                  {fmtUsd(fv)} <span className="text-xs font-normal text-white/80">{symbol}</span>
                </dd>
              </div>
              <div className="rounded-xl bg-surface-3/70 p-3.5 ring-1 ring-black/5">
                <dt className="text-[11px] uppercase tracking-wider text-fg-muted">Total compound gain</dt>
                <dd className="num mt-1 text-xl font-heading text-gain">
                  +{fmtUsd(gain)} <span className="text-xs font-normal text-fg-subtle">{symbol}</span>
                </dd>
              </div>
              <div className="rounded-xl bg-surface-3/60 p-3 ring-1 ring-black/5">
                <dt className="text-[11px] text-fg-muted">Growth multiple</dt>
                <dd className="num mt-0.5 text-base font-semibold">{multiple.toFixed(2)}x</dd>
              </div>
              <div className="rounded-xl bg-surface-3/60 p-3 ring-1 ring-black/5">
                <dt className="text-[11px] text-fg-muted">Extra vs simple return</dt>
                <dd className="num mt-0.5 text-base font-semibold text-accent">+{fmtUsd(compoundingBonus)} {symbol}</dd>
              </div>
            </dl>
          </div>
        </Card>

        <Card>
          <CardHeader
            title={<span className="flex items-center gap-2"><TrendingUp size={16} className="text-accent" aria-hidden /> Compounding curve ({selectedDays} days)</span>}
            subtitle={`Compounded value (${ratePct.toFixed(2)}%/day) vs non-compounded simple returns on ${fmtUsd(pv)} ${symbol}`}
          />
          <figure aria-label="Compounding growth projection chart" className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: 4 }}>
                <defs>
                  <linearGradient id="compFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7342e2" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#7342e2" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#ece8e1" vertical={false} />
                <XAxis dataKey="day" tickFormatter={(d) => `D${d}`} stroke="#7d8996" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#7d8996" fontSize={11} tickLine={false} axisLine={false} width={68} tickFormatter={(v) => `$${Math.round(Number(v)).toLocaleString('en-US')}`} />
                <Tooltip
                  contentStyle={{ background: '#ffffff', border: '1px solid #e4e0d8', borderRadius: 14, fontSize: 12, boxShadow: '0 12px 32px -12px rgba(25,40,55,0.25)', padding: '8px 12px' }}
                  labelFormatter={(d) => `Day ${d}`}
                  formatter={(value, name) => [`${fmtUsd(Number(value))} ${symbol}`, name === 'compounded' ? 'Compounded FV' : 'Simple return']}
                />
                <Area type="monotone" dataKey="compounded" stroke="#7342e2" strokeWidth={2.5} fill="url(#compFill)" />
                <Area type="monotone" dataKey="simple" stroke="#1f9e89" strokeWidth={1.75} strokeDasharray="4 4" fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </figure>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Horizon comparison"
          subtitle={`All five EliteWhale compounding horizons compared for PV = ${fmtUsd(pv)} ${symbol}.`}
        />
        <Table head={['Horizon', 'Daily return', 'Projected FV (low)', 'Projected FV (high)', 'Estimated gain range', 'Focus']}>
          {COMPOUNDING_TIERS.map((tier) => {
            const p = projectTier(pv, tier);
            return (
              <tr key={tier.days} className={tier.days === selectedDays ? 'bg-accent/[0.04]' : undefined}>
                <Td className="font-medium">{tier.days} Days</Td>
                <Td>{tier.rateRangeLabel}</Td>
                <Td className="num">{fmtUsd(p.minFv)} {symbol}</Td>
                <Td className="num font-semibold">{fmtUsd(p.maxFv)} {symbol}</Td>
                <Td className="num text-gain">+{fmtUsd(p.minGain)} – +{fmtUsd(p.maxGain)} {symbol}</Td>
                <Td className="text-fg-muted">{tier.headline}</Td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}
