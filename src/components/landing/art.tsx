import type { ReactNode, SVGProps } from 'react';

/*
 * Line illustrations for the landing page cards and sections, drawn in `currentColor` so the
 * surrounding card sets their colour (gold on navy, gold-ink on beige). Decorative only.
 */

function Svg({ children, viewBox = '0 0 240 160', ...rest }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg viewBox={viewBox} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false" {...rest}>
      {children}
    </svg>
  );
}

type ArtProps = { className?: string };

/** Candlesticks with a rising trend line. */
export function CandlesArt({ className }: ArtProps) {
  const candles = [
    [30, 112, 96, 128, 88],
    [58, 100, 84, 118, 76],
    [86, 104, 90, 116, 80],
    [114, 86, 66, 98, 58],
    [142, 74, 56, 88, 46],
    [170, 60, 40, 72, 30],
    [198, 46, 26, 58, 18],
  ];
  return (
    <Svg className={className}>
      {candles.map(([x, bottom, top, low, high]) => (
        <g key={x}>
          <line x1={x} y1={high} x2={x} y2={low} opacity={0.6} />
          <rect x={x! - 7} y={top} width={14} height={bottom! - top!} rx={2} fill="currentColor" fillOpacity={0.18} />
        </g>
      ))}
      <path d="M18 132 C 70 120, 110 96, 150 70 S 205 30, 226 14" strokeWidth={2} />
      <path d="M214 12 L226 14 L222 26" strokeWidth={2} />
    </Svg>
  );
}

/** A wireframe globe with an orbit. */
export function GlobeArt({ className }: ArtProps) {
  return (
    <Svg className={className} viewBox="0 0 200 200">
      <circle cx={100} cy={100} r={70} />
      <ellipse cx={100} cy={100} rx={30} ry={70} opacity={0.7} />
      <ellipse cx={100} cy={100} rx={55} ry={70} opacity={0.45} />
      <line x1={30} y1={100} x2={170} y2={100} opacity={0.7} />
      <path d="M38 66 H162 M38 134 H162" opacity={0.45} />
      <ellipse cx={100} cy={100} rx={96} ry={30} transform="rotate(-18 100 100)" strokeDasharray="3 6" opacity={0.8} />
      <circle cx={182} cy={74} r={4} fill="currentColor" />
      <circle cx={22} cy={128} r={2.5} fill="currentColor" opacity={0.7} />
    </Svg>
  );
}

/** A stack of coins. */
export function CoinsArt({ className }: ArtProps) {
  const ys = [118, 100, 82, 64];
  return (
    <Svg className={className}>
      {ys.map((y) => (
        <g key={y}>
          <path d={`M70 ${y} v14 a50 14 0 0 0 100 0 v-14`} fill="currentColor" fillOpacity={0.08} />
          <ellipse cx={120} cy={y} rx={50} ry={14} fill="currentColor" fillOpacity={0.12} />
        </g>
      ))}
      <ellipse cx={186} cy={128} rx={30} ry={9} opacity={0.6} />
      <path d="M156 128 v10 a30 9 0 0 0 60 0 v-10" opacity={0.6} />
      <text x={120} y={69} textAnchor="middle" fontSize={14} fill="currentColor" stroke="none" fontWeight={700}>
        $
      </text>
    </Svg>
  );
}

/** Rising bars with an arrow. */
export function BarsArt({ className }: ArtProps) {
  const bars = [24, 40, 58, 78, 100, 124];
  return (
    <Svg className={className}>
      {bars.map((h, i) => (
        <rect key={h} x={28 + i * 32} y={140 - h} width={20} height={h} rx={3} fill="currentColor" fillOpacity={0.1 + i * 0.04} />
      ))}
      <line x1={16} y1={140} x2={226} y2={140} opacity={0.6} />
      <path d="M30 104 L94 72 L130 84 L210 22" strokeWidth={2} />
      <path d="M196 20 L210 22 L208 36" strokeWidth={2} />
    </Svg>
  );
}

/** Connected nodes, like a team tree. */
export function NetworkArt({ className }: ArtProps) {
  const nodes: [number, number, number][] = [
    [120, 24, 9],
    [70, 72, 7],
    [170, 72, 7],
    [42, 124, 5],
    [96, 124, 5],
    [144, 124, 5],
    [198, 124, 5],
  ];
  const links = [
    [0, 1],
    [0, 2],
    [1, 3],
    [1, 4],
    [2, 5],
    [2, 6],
  ];
  return (
    <Svg className={className}>
      {links.map(([a, b]) => (
        <line key={`${a}-${b}`} x1={nodes[a!]![0]} y1={nodes[a!]![1]} x2={nodes[b!]![0]} y2={nodes[b!]![1]} opacity={0.6} />
      ))}
      {nodes.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="currentColor" fillOpacity={0.2} />
      ))}
    </Svg>
  );
}

/** Flowing lines, for section backdrops. */
export function WavesArt({ className }: ArtProps) {
  return (
    <Svg className={className} viewBox="0 0 600 200" preserveAspectRatio="none">
      {[0, 14, 28, 42, 56].map((o, i) => (
        <path key={o} d={`M0 ${120 + o / 2} C 120 ${60 + o}, 240 ${180 - o}, 360 ${110 + o / 3} S 520 ${50 + o}, 600 ${90 + o / 2}`} opacity={0.7 - i * 0.12} />
      ))}
    </Svg>
  );
}

/** Concentric target rings. */
export function TargetArt({ className }: ArtProps) {
  return (
    <Svg className={className} viewBox="0 0 200 200">
      {[76, 56, 36, 16].map((r, i) => (
        <circle key={r} cx={100} cy={100} r={r} opacity={0.4 + i * 0.15} fill={i === 3 ? 'currentColor' : 'none'} fillOpacity={0.3} />
      ))}
      <path d="M100 100 L170 30" strokeWidth={2} />
      <path d="M156 30 H170 V44" strokeWidth={2} />
    </Svg>
  );
}

/** A peak with a flag. */
export function PeakArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <path d="M20 140 L92 52 L120 84 L150 40 L220 140 Z" fill="currentColor" fillOpacity={0.1} />
      <path d="M92 52 L104 66 M150 40 L136 60 L150 56 L162 64" opacity={0.6} />
      <path d="M150 40 V12 L174 20 L150 28" fill="currentColor" fillOpacity={0.3} />
    </Svg>
  );
}

/** Stacked gold bars. */
export function GoldBarsArt({ className }: ArtProps) {
  const bar = (x: number, y: number) => <path d={`M${x} ${y} l12 -18 h52 l12 18 Z`} fill="currentColor" fillOpacity={0.15} />;
  return (
    <Svg className={className}>
      {bar(36, 140)}
      {bar(112, 140)}
      {bar(74, 118)}
      {bar(150, 118)}
      {bar(112, 96)}
      <path d="M206 30 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 Z" fill="currentColor" fillOpacity={0.5} />
    </Svg>
  );
}

/** A city skyline. */
export function SkylineArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <path d="M16 140 H226" opacity={0.6} />
      <rect x={30} y={84} width={34} height={56} fill="currentColor" fillOpacity={0.08} />
      <rect x={72} y={40} width={40} height={100} fill="currentColor" fillOpacity={0.14} />
      <rect x={120} y={64} width={32} height={76} fill="currentColor" fillOpacity={0.08} />
      <rect x={160} y={22} width={44} height={118} fill="currentColor" fillOpacity={0.16} />
      {[52, 68, 84, 100, 116].map((y) => (
        <path key={y} d={`M80 ${y} h8 M96 ${y} h8`} opacity={0.6} />
      ))}
      {[36, 54, 72, 90, 108, 126].map((y) => (
        <path key={y} d={`M168 ${y} h8 M188 ${y} h8`} opacity={0.6} />
      ))}
    </Svg>
  );
}

/** A payment card. */
export function CardArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <rect x={56} y={22} width={150} height={94} rx={12} opacity={0.5} transform="rotate(8 131 69)" />
      <rect x={34} y={44} width={150} height={94} rx={12} fill="currentColor" fillOpacity={0.12} />
      <rect x={52} y={70} width={26} height={20} rx={4} fill="currentColor" fillOpacity={0.35} />
      <path d="M52 112 h22 M82 112 h22 M112 112 h22 M142 112 h22" opacity={0.7} />
      <circle cx={156} cy={68} r={9} opacity={0.7} />
      <circle cx={168} cy={68} r={9} opacity={0.7} />
    </Svg>
  );
}

/** Code brackets on a screen. */
export function CodeArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <rect x={36} y={22} width={168} height={106} rx={10} fill="currentColor" fillOpacity={0.08} />
      <path d="M36 40 H204" opacity={0.6} />
      <circle cx={48} cy={31} r={2.5} fill="currentColor" />
      <circle cx={58} cy={31} r={2.5} fill="currentColor" opacity={0.6} />
      <path d="M96 64 L78 84 L96 104 M144 64 L162 84 L144 104 M128 58 L112 110" strokeWidth={2} />
      <path d="M90 140 H150 M120 128 V140" opacity={0.6} />
    </Svg>
  );
}

/** Two linked rings, for partnerships. */
export function LinkArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <circle cx={96} cy={80} r={46} fill="currentColor" fillOpacity={0.08} />
      <circle cx={146} cy={80} r={46} fill="currentColor" fillOpacity={0.08} />
      <path d="M121 42 A46 46 0 0 1 121 118" strokeWidth={2} />
      <circle cx={30} cy={34} r={3} fill="currentColor" opacity={0.6} />
      <circle cx={214} cy={128} r={3} fill="currentColor" opacity={0.6} />
    </Svg>
  );
}

/** Isometric blocks, for blockchain and ecosystem. */
export function BlocksArt({ className }: ArtProps) {
  const cube = (x: number, y: number, o: number) => (
    <g opacity={o}>
      <path d={`M${x} ${y} l26 -14 l26 14 l-26 14 Z`} fill="currentColor" fillOpacity={0.25} />
      <path d={`M${x} ${y} v30 l26 14 v-30 Z`} fill="currentColor" fillOpacity={0.12} />
      <path d={`M${x + 52} ${y} v30 l-26 14 v-30`} />
    </g>
  );
  return (
    <Svg className={className}>
      {cube(66, 96, 1)}
      {cube(118, 96, 0.85)}
      {cube(92, 54, 1)}
      {cube(144, 54, 0.6)}
      <path d="M40 40 h14 M47 33 v14 M196 120 h10 M201 115 v10" opacity={0.6} />
    </Svg>
  );
}

/** A shield with a check. */
export function ShieldArt({ className }: ArtProps) {
  return (
    <Svg className={className} viewBox="0 0 200 200">
      <path d="M100 26 L156 46 V96 C156 134 130 160 100 174 C70 160 44 134 44 96 V46 Z" fill="currentColor" fillOpacity={0.1} />
      <path d="M100 44 L140 58 V96 C140 124 122 144 100 156" opacity={0.5} />
      <path d="M76 100 L94 118 L128 82" strokeWidth={2.5} />
    </Svg>
  );
}

/** A mobile wallet screen. */
export function WalletArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <rect x={84} y={10} width={72} height={140} rx={14} fill="currentColor" fillOpacity={0.08} />
      <path d="M108 20 h24" opacity={0.6} />
      <rect x={96} y={48} width={48} height={32} rx={6} fill="currentColor" fillOpacity={0.2} />
      <path d="M96 96 h48 M96 108 h32 M96 120 h40" opacity={0.6} />
      <circle cx={48} cy={60} r={16} opacity={0.6} />
      <circle cx={196} cy={100} r={20} opacity={0.6} />
      <text x={48} y={65} textAnchor="middle" fontSize={14} fill="currentColor" stroke="none" fontWeight={700}>
        ₮
      </text>
      <text x={196} y={106} textAnchor="middle" fontSize={16} fill="currentColor" stroke="none" fontWeight={700}>
        ₿
      </text>
    </Svg>
  );
}

/** A game controller. */
export function GameArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <path d="M70 52 H170 C196 52 210 84 214 112 C218 136 196 146 182 128 L166 108 H74 L58 128 C44 146 22 136 26 112 C30 84 44 52 70 52 Z" fill="currentColor" fillOpacity={0.1} />
      <path d="M76 76 V100 M64 88 H88" strokeWidth={2} />
      <circle cx={160} cy={80} r={5} fill="currentColor" />
      <circle cx={176} cy={94} r={5} fill="currentColor" opacity={0.6} />
    </Svg>
  );
}

/** A robot head, for the AI agent. */
export function BotArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <rect x={70} y={46} width={100} height={78} rx={20} fill="currentColor" fillOpacity={0.1} />
      <circle cx={100} cy={82} r={9} fill="currentColor" fillOpacity={0.4} />
      <circle cx={140} cy={82} r={9} fill="currentColor" fillOpacity={0.4} />
      <path d="M104 106 h32" strokeWidth={2} />
      <path d="M120 46 V28" />
      <circle cx={120} cy={22} r={6} fill="currentColor" />
      <path d="M70 84 H56 M170 84 H184" />
    </Svg>
  );
}

/** A graduation cap. */
export function CapArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <path d="M120 30 L210 70 L120 110 L30 70 Z" fill="currentColor" fillOpacity={0.14} />
      <path d="M70 88 V122 C90 140 150 140 170 122 V88" />
      <path d="M210 70 V112" />
      <circle cx={210} cy={118} r={5} fill="currentColor" />
    </Svg>
  );
}

/** Ballot box, for the DAO. */
export function VoteArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <rect x={60} y={74} width={120} height={66} rx={8} fill="currentColor" fillOpacity={0.1} />
      <path d="M96 74 h48" strokeWidth={3} />
      <rect x={98} y={24} width={44} height={54} rx={4} fill="currentColor" fillOpacity={0.14} />
      <path d="M108 50 L117 59 L134 40" strokeWidth={2} />
    </Svg>
  );
}

/** Copy-trading: two charts mirrored. */
export function MirrorArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <path d="M20 110 L60 86 L92 98 L130 56" strokeWidth={2} />
      <path d="M110 140 L150 116 L182 128 L220 86" strokeWidth={2} opacity={0.6} strokeDasharray="5 5" />
      <circle cx={130} cy={56} r={6} fill="currentColor" />
      <circle cx={220} cy={86} r={6} fill="currentColor" opacity={0.6} />
      <path d="M140 40 C170 30 196 46 206 70" opacity={0.6} />
      <path d="M196 66 L206 70 L210 60" opacity={0.6} />
    </Svg>
  );
}

/** Infinity loop. */
export function InfinityArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <path d="M120 80 C 100 50, 50 50, 50 80 S 100 110, 120 80 S 190 50, 190 80 S 140 110, 120 80 Z" strokeWidth={2} fill="currentColor" fillOpacity={0.06} />
      <circle cx={50} cy={80} r={4} fill="currentColor" />
      <circle cx={190} cy={80} r={4} fill="currentColor" />
    </Svg>
  );
}

/** Envelope with a signal, for support. */
export function MailArt({ className }: ArtProps) {
  return (
    <Svg className={className}>
      <rect x={50} y={44} width={140} height={92} rx={10} fill="currentColor" fillOpacity={0.1} />
      <path d="M52 48 L120 98 L188 48" strokeWidth={2} />
      <path d="M184 30 a18 18 0 0 1 18 18 M184 18 a30 30 0 0 1 30 30" opacity={0.6} />
    </Svg>
  );
}
