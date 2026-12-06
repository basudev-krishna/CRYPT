import Link from 'next/link';
import {
  ArrowRightCircle,
  BadgeCheck,
  BookLock,
  Bot,
  Boxes,
  Building2,
  Calculator,
  CandlestickChart,
  CircleDollarSign,
  Code2,
  Coins,
  Copy,
  CreditCard,
  FileClock,
  Gamepad2,
  Gauge,
  Gem,
  Globe,
  GraduationCap,
  Handshake,
  Infinity as InfinityIcon,
  KeyRound,
  Landmark,
  Layers,
  LineChart,
  ListChecks,
  Mail,
  Mountain,
  PauseCircle,
  Scale,
  ScanSearch,
  Share2,
  ShieldCheck,
  Target,
  TrendingUp,
  Undo2,
  Users,
  Vote,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentType, ReactNode } from 'react';
import { LogoMark } from './hero';
import {
  BarsArt,
  BlocksArt,
  BotArt,
  CandlesArt,
  CapArt,
  CardArt,
  CodeArt,
  CoinsArt,
  GameArt,
  GlobeArt,
  GoldBarsArt,
  InfinityArt,
  LinkArt,
  MailArt,
  MirrorArt,
  NetworkArt,
  PeakArt,
  SkylineArt,
  TargetArt,
  VoteArt,
  WalletArt,
  WavesArt,
} from './art';
import { ELITEWHALE_ABOUT, ELITEWHALE_MISSION, ELITEWHALE_VISION, SOCIAL_LINKS, SUPPORT_EMAIL } from '@/components/support-contact';

/*
 * Marketing sections for the public landing page. Server components only: the
 * copy describes behaviour that exists in this repository, so keep it in step
 * with the code (seed networks, withdrawal policy checks, docs/accounting.md).
 */

const container = 'mx-auto max-w-[1280px] px-5 sm:px-8';
const card = 'rounded-3xl bg-white/70 ring-1 ring-black/5';
const headingStyle = { fontFamily: 'var(--font-heading)', lineHeight: 1.1, letterSpacing: '-0.01em' } as const;

/* Brand palette: navy, gold and beige (the EliteWhale presentation). */
const NAVY = '#0f1d3a';
const NAVY_FILL = 'linear-gradient(150deg, #13254a 0%, #0f1d3a 55%, #0b1630 100%)';
const GOLD_TEXT = 'linear-gradient(180deg, #ecd08a 0%, #c9a14a 55%, #94701f 100%)';
const GOLD_FILL = 'linear-gradient(135deg, #f3dc9c 0%, #d4ad57 45%, #a77d2a 100%)';
const BEIGE = '#f3ede2';
const BEIGE_CARD = 'linear-gradient(160deg, #fffcf6 0%, #f8f0e1 100%)';

type Tone = 'navy' | 'beige';

/** Gold eyebrow with rules on either side, a heading with a gold last word, and an intro. */
function SectionHeader({ eyebrow, title, gold, intro, tone = 'beige', center = false }: { eyebrow: string; title: string; gold?: string; intro?: string; tone?: Tone; center?: boolean }) {
  return (
    <header className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <p className={`flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.28em] ${center ? 'justify-center' : ''}`} style={{ color: tone === 'navy' ? '#d9b866' : '#94701f' }}>
        <span className="h-px w-8" style={{ background: 'currentColor', opacity: 0.6 }} aria-hidden />
        {eyebrow}
        {center ? <span className="h-px w-8" style={{ background: 'currentColor', opacity: 0.6 }} aria-hidden /> : null}
      </p>
      <h2 className="mt-4" style={{ ...headingStyle, fontSize: 'clamp(1.7rem, 3.8vw, 2.8rem)', color: tone === 'navy' ? BEIGE : NAVY }}>
        {title}
        {gold ? (
          <>
            {' '}
            <span style={{ backgroundImage: GOLD_TEXT, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{gold}</span>
          </>
        ) : null}
      </h2>
      {intro ? <p className={`mt-4 text-[15px] leading-relaxed sm:text-base ${tone === 'navy' ? 'text-[#e9e1d0]/75' : 'opacity-75'}`}>{intro}</p> : null}
    </header>
  );
}

/** Round icon medallion: gold ring around a navy disc with a gold icon, like the presentation's badges. */
function Medallion({ icon: Icon, size = 48 }: { icon: ComponentType<{ size?: number }>; size?: number }) {
  return (
    <span className="inline-grid shrink-0 place-items-center rounded-full p-[1.5px] shadow-[0_8px_20px_-8px_rgba(201,161,74,0.7)]" style={{ width: size, height: size, background: GOLD_FILL }}>
      <span aria-hidden className="grid h-full w-full place-items-center rounded-full" style={{ background: NAVY_FILL, color: '#e8cd86' }}>
        <Icon size={Math.round(size * 0.44)} />
      </span>
    </span>
  );
}

/**
 * A feature card with a line illustration in its lower corner. Navy cards carry gold art, beige
 * cards gold-ink art; alternate them for the presentation's rhythm.
 */
function ArtCard({ tone, icon, art: Art, index, title, children, className = '' }: { tone: Tone; icon: LucideIcon; art: ComponentType<{ className?: string }>; index?: string; title: ReactNode; children: ReactNode; className?: string }) {
  const navy = tone === 'navy';
  return (
    <article
      className={`group relative isolate flex flex-col overflow-hidden rounded-3xl p-6 transition duration-300 hover:-translate-y-1 sm:p-7 ${className}`}
      style={{
        background: navy ? NAVY_FILL : BEIGE_CARD,
        color: navy ? BEIGE : NAVY,
        boxShadow: navy ? '0 24px 48px -28px rgba(11,22,48,0.9), inset 0 0 0 1px rgba(217,184,102,0.28)' : '0 20px 44px -30px rgba(11,22,48,0.45), inset 0 0 0 1px rgba(201,161,74,0.35)',
      }}
    >
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 -z-10 h-36 w-36 rounded-full blur-2xl" style={{ background: navy ? 'rgba(201,161,74,0.12)' : 'rgba(201,161,74,0.16)' }} />
      <Art className={`pointer-events-none absolute -bottom-4 -right-4 -z-10 w-[54%] max-w-[190px] origin-bottom-right transition duration-500 group-hover:scale-110 group-hover:opacity-60 ${navy ? 'text-[#d9b866] opacity-40' : 'text-[#a77d2a] opacity-30'}`} />
      <div className="flex items-center justify-between">
        <Medallion icon={icon} />
        {index ? (
          <span className="text-sm font-semibold tabular-nums" style={{ color: navy ? '#d9b866' : '#a77d2a' }}>
            {index}
          </span>
        ) : null}
      </div>
      <h3 className="mt-5 text-lg font-semibold leading-snug">{title}</h3>
      <div className={`mt-2 max-w-[92%] text-[14.5px] leading-relaxed ${navy ? 'text-[#e9e1d0]/80' : 'opacity-75'}`}>{children}</div>
      <span aria-hidden className="mt-auto block h-px w-10 pt-10" style={{ borderBottom: `1px solid ${navy ? 'rgba(217,184,102,0.55)' : 'rgba(167,125,42,0.5)'}` }} />
    </article>
  );
}

/** A section on navy with a glowing globe and a fine gold grid behind its content. */
function NavySection({ id, children, label }: { id?: string; children: ReactNode; label?: string }) {
  return (
    <section id={id} aria-label={label} className="relative isolate scroll-mt-8 overflow-hidden py-20 sm:py-28" style={{ background: NAVY_FILL, color: BEIGE }}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.08]"
        style={{
          backgroundImage: 'linear-gradient(rgba(217,184,102,1) 1px, transparent 1px), linear-gradient(90deg, rgba(217,184,102,1) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
          maskImage: 'radial-gradient(ellipse 80% 70% at 70% 30%, #000 20%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 70% 30%, #000 20%, transparent 75%)',
        }}
      />
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 -z-10 h-[520px] w-[520px] rounded-full blur-3xl" style={{ background: 'radial-gradient(circle, rgba(201,161,74,0.28), transparent 65%)' }} />
      <GlobeArt className="pointer-events-none absolute -right-24 top-10 -z-10 w-[420px] text-[#d9b866] opacity-[0.14] sm:w-[560px]" />
      <WavesArt className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40 w-full text-[#d9b866] opacity-[0.12]" />
      {children}
    </section>
  );
}

/** A beige section with soft gold waves along its top edge. */
function BeigeSection({ id, children, className = '' }: { id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={`relative isolate scroll-mt-8 overflow-hidden py-20 sm:py-28 ${className}`} style={{ background: BEIGE, color: NAVY }}>
      <WavesArt className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-44 w-full text-[#c9a14a] opacity-[0.18]" />
      <div aria-hidden className="pointer-events-none absolute -left-40 bottom-0 -z-10 h-96 w-96 rounded-full blur-3xl" style={{ background: 'radial-gradient(circle, rgba(201,161,74,0.16), transparent 65%)' }} />
      {children}
    </section>
  );
}

function IconBadge({ icon }: { icon: LucideIcon }) {
  return <Medallion icon={icon} size={42} />;
}

/* ------------------------------------------------------------- showcase */

const SHOWCASE_VIDEO = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260518_003132_8b7edcb6-c64d-4a52-a9ca-879942e122ad.mp4';

/** The brand film, framed on its own below the hero. */
export function VideoShowcase() {
  return (
    <section aria-label="EliteWhale film" className="pb-10 pt-16 sm:pt-20" style={{ background: 'var(--color-login-bg)' }}>
      <div className={container}>
        <div className="relative overflow-hidden rounded-[32px] shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)]" style={{ border: '1px solid rgba(217,178,95,0.35)' }}>
          {/* Gradient shows while the video loads, and stays if it fails. */}
          <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #0b1120 0%, #1c2233 60%, #3a2f1a 100%)' }} aria-hidden />
          <video className="relative block aspect-[16/9] w-full object-cover sm:aspect-[21/9]" src={SHOWCASE_VIDEO} autoPlay muted loop playsInline preload="metadata" aria-hidden />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(0deg, rgba(6,8,13,0.85) 0%, rgba(6,8,13,0.15) 55%, rgba(6,8,13,0) 100%)' }} aria-hidden />
          <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.34em] text-[#d9b25f]">Trade · Invest · Grow · Together</p>
            <p className="mt-2 text-[#f6efdf]" style={{ ...headingStyle, fontSize: 'clamp(1.4rem, 3.6vw, 2.6rem)' }}>
              Invest smarter. Grow bigger.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ about */

const ABOUT_POINTS: { icon: LucideIcon; title: string }[] = [
  { icon: Boxes, title: 'Web3 ecosystem' },
  { icon: ShieldCheck, title: 'Transparent trading' },
  { icon: Coins, title: 'Staking & rewards' },
  { icon: Users, title: 'Community driven' },
];

/** The group's own description and purpose (from the EliteWhale presentation). */
export function AboutEliteWhale() {
  return (
    <BeigeSection id="about">
      <div className={`${container} grid items-center gap-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] lg:gap-16`}>
        <div>
          <SectionHeader eyebrow="About" title="Built for real utility and the next generation of" gold="Web3 users." />
          {ELITEWHALE_ABOUT.map((p) => (
            <p key={p} className="mt-4 text-[15px] leading-relaxed opacity-75 sm:text-base">
              {p}
            </p>
          ))}
          <ul className="mt-9 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {ABOUT_POINTS.map((p) => (
              <li key={p.title} className="flex flex-col items-center gap-3 rounded-2xl px-2 py-4 text-center text-sm font-medium transition hover:bg-white/60">
                <Medallion icon={p.icon} size={56} />
                {p.title}
                <span aria-hidden className="h-px w-6" style={{ background: '#c9a14a' }} />
              </li>
            ))}
          </ul>
        </div>
        <div className="grid gap-4">
          <ArtCard tone="navy" icon={Target} art={TargetArt} title="Vision">
            {ELITEWHALE_VISION}
          </ArtCard>
          <ArtCard tone="beige" icon={Mountain} art={PeakArt} title="Mission">
            {ELITEWHALE_MISSION}
          </ArtCard>
        </div>
      </div>
    </BeigeSection>
  );
}

/* ---------------------------------------------------------------- roadmap */

const ROADMAP: { year: number; icon: LucideIcon; art: ComponentType<{ className?: string }>; title: string; body: string }[] = [
  { year: 2027, icon: Users, art: NetworkArt, title: 'Foundation & global expansion', body: 'Build a strong global community and reach key markets with a solid ecosystem foundation.' },
  { year: 2028, icon: Handshake, art: LinkArt, title: 'Global ecosystem growth', body: 'Expand internationally, establish strategic partnerships, and enhance liquidity and infrastructure.' },
  { year: 2029, icon: Boxes, art: BlocksArt, title: 'DeFi & technology expansion', body: 'Develop advanced DeFi products, dApps, smart-contract utilities and a broader ecosystem for Web3 users.' },
  { year: 2030, icon: Globe, art: GlobeArt, title: 'Global Web3 network', body: 'Expand into multiple global markets, strengthen the developer ecosystem, and create strategic blockchain partnerships.' },
  { year: 2031, icon: TrendingUp, art: BarsArt, title: 'Mass adoption', body: 'Focus on mainstream Web3 adoption, ecosystem integrations, real-world utility and a larger global community.' },
  { year: 2032, icon: InfinityIcon, art: InfinityArt, title: 'Global Web3 ecosystem', body: 'Establish EliteWhale as a comprehensive ecosystem connecting users, technology, digital assets and blockchain applications worldwide.' },
];

export function Roadmap() {
  return (
    <NavySection id="roadmap">
      <div className={container}>
        <SectionHeader tone="navy" eyebrow="Future plan" title="Our roadmap towards a" gold="global Web3 ecosystem." intro="Build, expand, innovate, empower. These are plans and targets, not commitments, and timings may change." />
        <ol className="relative mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {ROADMAP.map((r, i) => (
            <li key={r.year} className="flex">
              <ArtCard
                tone={i % 2 === 0 ? 'navy' : 'beige'}
                icon={r.icon}
                art={r.art}
                className="w-full"
                title={
                  <>
                    <span className="mb-1 block text-3xl tabular-nums" style={{ ...headingStyle, backgroundImage: GOLD_TEXT, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
                      {r.year}
                    </span>
                    {r.title}
                  </>
                }
              >
                {r.body}
              </ArtCard>
            </li>
          ))}
        </ol>
        {/* Timeline rail with a node per year, as in the presentation. */}
        <div aria-hidden className="relative mt-10 hidden h-6 lg:block">
          <div className="absolute inset-x-0 top-1/2 h-px" style={{ background: 'linear-gradient(90deg, rgba(217,184,102,0), rgba(217,184,102,0.8) 10%, rgba(217,184,102,0.8) 90%, rgba(217,184,102,0))' }} />
          <div className="absolute inset-x-[8%] top-0 flex justify-between">
            {ROADMAP.map((r) => (
              <span key={r.year} className="grid h-6 w-6 place-items-center rounded-full" style={{ background: GOLD_FILL, boxShadow: '0 0 14px rgba(232,205,134,0.7)' }}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: NAVY }} />
              </span>
            ))}
          </div>
        </div>
      </div>
    </NavySection>
  );
}

/* ------------------------------------------------------ upcoming projects */

const PROJECTS: { icon: LucideIcon; art: ComponentType<{ className?: string }>; title: string; body: string }[] = [
  { icon: CreditCard, art: CardArt, title: 'Elite Crypto Card', body: 'Spend your crypto anywhere in the world with real utility.' },
  { icon: Gamepad2, art: GameArt, title: 'Gaming', body: 'Play, earn and own with blockchain-powered gaming experiences.' },
  { icon: CandlestickChart, art: CandlesArt, title: 'Elite Crypto Exchange', body: 'A fast, secure and next-generation crypto exchange.' },
  { icon: Wallet, art: WalletArt, title: 'Elite Crypto Wallet', body: 'A secure, simple and powerful Web3 wallet for everyone.' },
  { icon: CircleDollarSign, art: CoinsArt, title: 'Elite Pay', body: 'Seamless crypto payments for global businesses and users.' },
  { icon: GraduationCap, art: CapArt, title: 'Elite Academy', body: 'Learn, trade and grow with expert-led Web3 education.' },
  { icon: Vote, art: VoteArt, title: 'Elite DAO', body: 'A decentralized, community-driven ecosystem.' },
  { icon: Bot, art: BotArt, title: 'Elite AI Agent', body: 'AI-powered trading agents for smarter and faster decisions.' },
  { icon: LineChart, art: BarsArt, title: 'Elite Forex Broker', body: 'Trade forex with advanced tools, low spreads and global access.' },
  { icon: Copy, art: MirrorArt, title: 'Elite Copy Trading', body: 'Follow top traders and copy strategies automatically.' },
];

export function UpcomingProjects() {
  return (
    <BeigeSection id="projects">
      <div className={container}>
        <SectionHeader eyebrow="Upcoming" title="Our upcoming" gold="projects." intro="Innovative products for a global Web3 economy. None of these is available yet." />
        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {PROJECTS.map((p, i) => (
            // Checkerboard: alternate tones along each row and flip them between the two rows.
            <li key={p.title} className="flex">
              <ArtCard tone={(i + Math.floor(i / 5)) % 2 === 0 ? 'navy' : 'beige'} icon={p.icon} art={p.art} index={String(i + 1).padStart(2, '0')} title={p.title} className="w-full min-h-[250px]">
                {p.body}
              </ArtCard>
            </li>
          ))}
        </ul>
      </div>
    </BeigeSection>
  );
}

/* ---------------------------------------------------------- revenue model */

const REVENUE: { icon: LucideIcon; art: ComponentType<{ className?: string }>; title: string; body: string }[] = [
  { icon: CandlestickChart, art: CandlesArt, title: 'Forex', body: 'Trading spreads, commissions and premium services for global traders.' },
  { icon: Coins, art: CoinsArt, title: 'Crypto & Web3', body: 'Trading fees, staking rewards, token utilities and ecosystem products.' },
  { icon: Building2, art: SkylineArt, title: 'Real estate', body: 'Property investments, development projects and asset-management opportunities.' },
  { icon: Gem, art: GoldBarsArt, title: 'Physical gold import & export', body: 'Sourcing, importing and exporting physical gold through secure and trusted supply channels.' },
  { icon: CreditCard, art: CardArt, title: 'Payments', body: 'Transaction fees, cross-border payments and merchant solutions through our payment infrastructure.' },
  { icon: Code2, art: CodeArt, title: 'Technology', body: 'Trading tools, AI systems and Web3 solutions with licensing and subscription revenue.' },
  { icon: Handshake, art: LinkArt, title: 'Strategic partnerships', body: 'Collaborations with global brands, institutions and Web3 projects for mutual growth.' },
  { icon: Share2, art: NetworkArt, title: 'IB partner', body: 'Introducing brokers earn commissions through user referrals and trading volume across our platforms.' },
];

export function RevenueModel() {
  return (
    <NavySection id="revenue">
      <div className={container}>
        <SectionHeader
          tone="navy"
          eyebrow="Our business"
          title="Our revenue"
          gold="models."
          intro="Diverse revenue streams for a stronger, more sustainable future. These are the business areas EliteWhale is building towards; your balance here still moves only with the results actually recorded in the ledger."
        />
        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {REVENUE.map((r, i) => (
            <li key={r.title} className="flex">
              <ArtCard tone={(i + Math.floor(i / 4)) % 2 === 0 ? 'beige' : 'navy'} icon={r.icon} art={r.art} index={String(i + 1).padStart(2, '0')} title={r.title} className="w-full min-h-[260px]">
                {r.body}
              </ArtCard>
            </li>
          ))}
        </ul>
      </div>
    </NavySection>
  );
}

/* ---------------------------------------------------------------- support */

export function Support() {
  return (
    <BeigeSection id="support">
      <div className={container}>
        <div className="relative isolate grid gap-10 overflow-hidden rounded-[32px] p-8 sm:p-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" style={{ background: NAVY_FILL, color: BEIGE, boxShadow: '0 30px 60px -30px rgba(11,22,48,0.8), inset 0 0 0 1px rgba(217,184,102,0.3)' }}>
          <MailArt className="pointer-events-none absolute -bottom-8 -right-6 -z-10 w-64 text-[#d9b866] opacity-[0.16] max-sm:hidden" />
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 -z-10 h-72 w-72 rounded-full blur-3xl" style={{ background: 'rgba(201,161,74,0.12)' }} />
          <div>
            <SectionHeader tone="navy" eyebrow="Support" title="We are here" gold="to help." intro="Questions about your account, deposits or withdrawals? Email us, or reach the community on any of our channels." />
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-8 inline-flex max-w-full items-center gap-3 break-all rounded-full px-6 py-3.5 text-sm font-semibold transition hover:brightness-110"
              style={{ background: GOLD_FILL, color: '#1b1407', boxShadow: '0 10px 30px -10px rgba(217,178,95,0.7)' }}
            >
              <Mail size={18} className="shrink-0" aria-hidden />
              {SUPPORT_EMAIL}
            </a>
          </div>
          <ul className="grid content-center gap-3 sm:grid-cols-2">
            {SOCIAL_LINKS.map((s) => (
              <li key={s.label}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-2xl bg-white/[0.05] px-5 py-4 text-sm font-medium ring-1 ring-[#d9b866]/25 transition hover:bg-white/[0.1] hover:ring-[#d9b866]/60"
                >
                  <Medallion icon={s.icon} size={38} />
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </BeigeSection>
  );
}

/* ------------------------------------------------------------------ facts */

const FACTS = [
  { value: '0', label: 'floating-point operations on money', note: 'bigint base units, 18-dp fixed point' },
  { value: '100%', label: 'of balances derived from the journal', note: 'double-entry, append-only' },
  { value: '1×', label: 'credit per deposit, however often it is retried', note: 'deterministic idempotency keys' },
  { value: '100%', label: 'of staff actions on the record', note: 'documented reason, audit log, alerts' },
];

export function FactStrip() {
  return (
    <section aria-label="Key facts" className="border-y border-black/10 bg-white/50">
      <dl className={`${container} grid grid-cols-2 gap-x-6 gap-y-8 py-10 lg:grid-cols-4`}>
        {FACTS.map((f) => (
          <div key={f.label}>
            <dt className="sr-only">{f.label}</dt>
            <dd>
              <span className="block text-3xl sm:text-4xl" style={headingStyle}>
                {f.value}
              </span>
              <span className="mt-2 block text-sm font-medium">{f.label}</span>
              <span className="mt-1 block text-xs opacity-60">{f.note}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ----------------------------------------------------------- how it works */

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Wallet,
    title: 'Deposit test USDT',
    body: 'Send an allowlisted test token to your personal deposit address. It is held in suspense until it has enough confirmations and has passed screening, and only then is it credited to your available balance.',
  },
  {
    icon: Layers,
    title: 'Subscribe to the pool',
    body: 'Move available funds into the pooled investment. You receive units at the next NAV per unit after your request (forward pricing), rounded down in favour of the pool.',
  },
  {
    icon: LineChart,
    title: 'Track valued results',
    body: 'At each valuation the pool is marked to market from imported trade executions and prices, and fees are accrued inside the NAV. Your result is your units × the change in NAV per unit.',
  },
  {
    icon: CircleDollarSign,
    title: 'Redeem and withdraw',
    body: 'Redeem units back to your available balance, then request a withdrawal. Funds are reserved immediately and paid out only after every policy check passes.',
  },
];

/** Group mode replaces the first step: one shared watched wallet, deposits attributed by the member's signed sending wallet. */
const GROUP_DEPOSIT_STEP = {
  icon: Wallet,
  title: 'Deposit USDT',
  body: 'Register and sign for your sending wallet, then send USDT (BEP20) on BNB Smart Chain to the group wallet. Each transfer is matched to you by its sending wallet and credited only after enough confirmations.',
};

export function HowItWorks({ realFunds }: { realFunds: boolean }) {
  const steps = realFunds ? [GROUP_DEPOSIT_STEP, ...STEPS.slice(1)] : STEPS;
  return (
    <section id="how-it-works" className={`${container} scroll-mt-8 py-20 sm:py-28`}>
      <SectionHeader
        eyebrow="How it works"
        title="Four steps, each one a ledger entry you can inspect."
        intro="Every step below posts a balanced journal entry. Your dashboard, statements and the operator's treasury view all read from the same journal."
      />
      <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={s.title} className={`${card} relative p-7`}>
            <div className="flex items-center justify-between">
              <IconBadge icon={s.icon} />
              <span className="text-xs font-semibold tabular-nums opacity-40">0{i + 1}</span>
            </div>
            <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
            <p className="mt-2 text-[15px] leading-relaxed opacity-75">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ---------------------------------------------------------------- pillars */

const PILLARS: { id: string; icon: LucideIcon; title: string; body: string; points: string[] }[] = [
  {
    id: 'ledger',
    icon: BookLock,
    title: 'Ledger-derived balances',
    body: 'Every balance is computed from an immutable double-entry ledger. Corrections are visible reversal entries, never silent edits.',
    points: ['Journal rows cannot be updated or deleted at the database-grant level', 'Integrity check: every token balances, every cache matches the journal', 'Each entry carries a business idempotency key'],
  },
  {
    id: 'deposits',
    icon: ScanSearch,
    title: 'Deposits credited exactly once',
    body: 'Transfers are verified on chain against an explicit token allowlist and credited only after the required confirmations and compliance checks.',
    points: ['Unsupported tokens and below-minimum amounts are held, not credited', 'Transfers reorged out before credit are never credited; reappearing ones go to manual recovery', 'Unverified accounts are held for review'],
  },
  {
    id: 'performance',
    icon: Calculator,
    title: 'Results from real executions',
    body: 'Performance is calculated from imported trade executions and market prices using a unitized NAV. No fixed rates, no scheduled balance increases. Losses are shown.',
    points: ['Missing or stale prices stop the valuation instead of guessing', 'Realized, unrealized and fee effects are reported separately', 'Simulated venue results are labelled as simulated'],
  },
  {
    id: 'withdrawals',
    icon: ShieldCheck,
    title: 'Policy-gated withdrawals',
    body: 'Payouts are automated only when limits, address screening, liquidity and reconciliation checks all pass, with step-up authentication.',
    points: ['Funds are reserved under a row lock before any payout starts', 'Retried payouts reuse the same custody request key', 'Any custody or chain disagreement pauses payouts'],
  },
];

export function Pillars() {
  return (
    <section id="principles" className="scroll-mt-8 bg-white/40 py-20 sm:py-28">
      <div className={container}>
        <SectionHeader eyebrow="Principles" title="Built so the numbers can be checked." />
        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {PILLARS.map((p) => (
            <article key={p.id} id={p.id} className={`${card} scroll-mt-8 p-7`}>
              <IconBadge icon={p.icon} />
              <h3 className="mt-5 text-lg font-semibold">{p.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed opacity-75">{p.body}</p>
              <ul className="mt-5 space-y-2 border-t border-black/5 pt-5 text-sm">
                {p.points.map((pt) => (
                  <li key={pt} className="flex gap-2.5">
                    <BadgeCheck size={16} className="mt-0.5 shrink-0" style={{ color: 'var(--color-accent)' }} aria-hidden />
                    <span className="opacity-80">{pt}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------ NAV example */

const NAV_ROWS: { label: string; value: string; emphasis?: boolean }[] = [
  { label: 'Units outstanding', value: '100,000.00' },
  { label: 'NAV per unit at the previous strike', value: '1.000000' },
  { label: 'Gross asset value after trading', value: '102,000.00 USDT' },
  { label: 'Management fee accrued (e.g. 2% p.a., 1 day)', value: '− 5.59 USDT' },
  { label: 'Performance fee (10% of gain above high-water mark)', value: '− 199.44 USDT' },
  { label: 'Net asset value', value: '101,794.97 USDT' },
  { label: 'New NAV per unit', value: '1.017950', emphasis: true },
];

export function NavExplainer() {
  return (
    <section id="nav" className={`${container} scroll-mt-8 py-20 sm:py-28`}>
      <div className="grid items-start gap-12 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <SectionHeader
            eyebrow="Valuation"
            title="One number per strike: NAV per unit."
            intro="The pool's net asset value is the market value of its positions and cash at the venue, minus accrued fees. Dividing by units outstanding gives NAV per unit, which every investor shares. Nobody is promised a rate; the strike moves with trading results, up or down."
          />
          <ul className="mt-8 space-y-3 text-[15px]">
            {[
              'Fees round down and are capped so NAV never goes negative.',
              'The performance fee is charged only above the previous high-water mark.',
              'Late subscribers do not share in results from before they joined.',
            ].map((t) => (
              <li key={t} className="flex gap-2.5">
                <Scale size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--color-accent)' }} aria-hidden />
                <span className="opacity-80">{t}</span>
              </li>
            ))}
          </ul>
        </div>

        <figure className={`${card} overflow-hidden`}>
          <figcaption className="flex items-center justify-between border-b border-black/5 px-7 py-4 text-sm">
            <span className="font-semibold">Worked example</span>
            <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-xs opacity-70">Illustrative, rounded</span>
          </figcaption>
          <table className="w-full text-sm">
            <tbody>
              {NAV_ROWS.map((r) => (
                <tr key={r.label} className="border-b border-black/5 last:border-0">
                  <th scope="row" className="px-7 py-3.5 text-left font-normal opacity-75">
                    {r.label}
                  </th>
                  <td className={`px-7 py-3.5 text-right tabular-nums ${r.emphasis ? 'font-semibold' : ''}`} style={r.emphasis ? { color: 'var(--color-accent)' } : undefined}>
                    {r.value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-black/5 bg-black/[0.02] px-7 py-4 text-sm leading-relaxed">
            An investor holding <strong>5,000 units</strong> before the strike gets 5,000 × (1.017950 − 1.000000) = <strong>+89.75 USDT</strong>. Had trading lost money,
            the same formula would produce a loss.
          </p>
        </figure>
      </div>
    </section>
  );
}

/* ---------------------------------------------------- withdrawal controls */

const REQUEST_CHECKS = ['Withdrawals not paused', 'Network active', 'Account active & KYC approved', 'Valid address, not a platform deposit address', 'Minimum amount and fee covered', 'Per-transaction, daily and global limits', 'Request velocity'];
const PAYOUT_CHECKS = ['Address screening result', 'New-address cooldown', 'Large-amount compliance review', 'Hot-wallet liquidity', 'Fresh, clean treasury reconciliation'];

export function WithdrawalControls() {
  return (
    <section id="controls" className="scroll-mt-8 py-20 text-[#f2f2ee] sm:py-28" style={{ background: 'var(--color-text)' }}>
      <div className={container}>
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#d9b866]">Withdrawals</p>
          <h2 className="mt-3" style={{ ...headingStyle, fontSize: 'clamp(1.5rem, 3.5vw, 2.4rem)' }}>
            Two checkpoints. Unknown means hold, never approve.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed opacity-75 sm:text-base">
            Each decision is stored with the policy version that produced it, so any outcome can be explained after the fact. Policies are versioned and immutable.
          </p>
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-[1fr_1fr_0.9fr]">
          <CheckList icon={ListChecks} title="At request" subtitle="Any failure rejects before funds are reserved" items={REQUEST_CHECKS} />
          <CheckList icon={FileClock} title="Before payout" subtitle="Approve, hold, send to manual review, or reject and release" items={PAYOUT_CHECKS} />
          <div className="rounded-3xl bg-white/[0.06] p-7 ring-1 ring-white/10">
            <PauseCircle size={22} className="text-[#d9b866]" aria-hidden />
            <h3 className="mt-4 text-lg font-semibold">Automatic pause</h3>
            <p className="mt-2 text-[15px] leading-relaxed opacity-75">
              If treasury reconciliation finds a discrepancy, or custody and chain disagree about a payout, withdrawals pause platform-wide. Resuming needs an admin other than the one who paused.
            </p>
            <p className="mt-4 text-[15px] leading-relaxed opacity-75">Reserved funds stay in your account while paused.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function CheckList({ icon: Icon, title, subtitle, items }: { icon: LucideIcon; title: string; subtitle: string; items: string[] }) {
  return (
    <div className="rounded-3xl bg-white/[0.06] p-7 ring-1 ring-white/10">
      <Icon size={22} className="text-[#d9b866]" aria-hidden />
      <h3 className="mt-4 text-lg font-semibold">{title}</h3>
      <p className="mt-1 text-sm opacity-60">{subtitle}</p>
      <ul className="mt-5 space-y-2.5 text-[15px]">
        {items.map((it) => (
          <li key={it} className="flex gap-2.5">
            <BadgeCheck size={16} className="mt-1 shrink-0 text-[#d9b866]" aria-hidden />
            <span className="opacity-85">{it}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --------------------------------------------------------------- security */

const SECURITY: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: KeyRound, title: 'Optional two-factor', body: 'Any member can add an authenticator app; once enabled, every sign-in needs the code.' },
  { icon: Undo2, title: 'Harmless retries', body: 'Jobs, API calls and custody requests are idempotent, so a retry never pays or credits twice.' },
  { icon: Landmark, title: 'Least-privilege database roles', body: 'Web and worker connect as separate roles with column-level grants; row-level security covers client access.' },
  { icon: Gauge, title: 'Hardened HTTP layer', body: 'CSRF protection, rate limits and strict security headers on every route; internal calls are HMAC-signed with nonces.' },
];

export function Security() {
  return (
    <section id="security" className={`${container} scroll-mt-8 py-20 sm:py-28`}>
      <SectionHeader eyebrow="Security" title="Authorization lives on the server." intro="The browser never decides what you are allowed to do. Every request is checked against your session and permissions, and every staff action leaves an audit record." />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {SECURITY.map((s) => (
          <article key={s.title} className={`${card} p-7`}>
            <IconBadge icon={s.icon} />
            <h3 className="mt-5 font-semibold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed opacity-75">{s.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

/* --------------------------------------------------------------- networks */

const NETWORKS = [
  { name: 'Simulated EVM', kind: 'Development chain', confirmations: 3, status: 'Active' },
  { name: 'Ethereum Sepolia', kind: 'Public testnet', confirmations: 12, status: 'Configurable' },
  { name: 'BNB Smart Chain testnet', kind: 'Public testnet', confirmations: 15, status: 'Configurable' },
  { name: 'TRON Nile', kind: 'Public testnet', confirmations: 20, status: 'Planned' },
  { name: 'All mainnets', kind: 'Real-value networks', confirmations: null, status: 'Blocked in code' },
];

const COMPONENTS = [
  { name: 'Ledger, NAV and withdrawal policy', status: 'Implemented' },
  { name: 'Custody provider', status: 'Simulated' },
  { name: 'Trading venue', status: 'Simulated' },
  { name: 'Sanctions & wallet screening', status: 'Mocked' },
  { name: 'KYC verification', status: 'Manual review' },
];

function StatusPill({ status }: { status: string }) {
  const tone =
    status === 'Active' || status === 'Implemented'
      ? { background: 'rgba(47,191,138,0.14)', color: '#17805a' }
      : status === 'Blocked in code'
        ? { background: 'rgba(240,106,106,0.14)', color: '#b23b3b' }
        : { background: 'rgba(201,161,74,0.16)', color: 'var(--color-accent)' };
  return (
    <span className="inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium" style={tone}>
      {status}
    </span>
  );
}

export function NetworksAndStatus() {
  return (
    <section id="networks" className="scroll-mt-8 bg-white/40 py-20 sm:py-28">
      <div className={container}>
        <SectionHeader
          eyebrow="Networks & status"
          title="What is live, what is simulated."
          intro="This build only runs on test networks. The database refuses to activate a mainnet, and both the web server and worker refuse to start if real funds are enabled."
        />
        <div className="mt-12 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className={`${card} overflow-x-auto`}>
            <table className="w-full min-w-[480px] text-sm">
              <caption className="sr-only">Supported networks</caption>
              <thead>
                <tr className="border-b border-black/5 text-left text-xs uppercase tracking-wider opacity-60">
                  <th scope="col" className="px-6 py-4 font-medium">Network</th>
                  <th scope="col" className="px-6 py-4 font-medium">Type</th>
                  <th scope="col" className="px-6 py-4 text-right font-medium">Confirmations</th>
                  <th scope="col" className="px-6 py-4 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {NETWORKS.map((n) => (
                  <tr key={n.name} className="border-b border-black/5 last:border-0">
                    <th scope="row" className="px-6 py-3.5 text-left font-medium">{n.name}</th>
                    <td className="px-6 py-3.5 opacity-70">{n.kind}</td>
                    <td className="px-6 py-3.5 text-right tabular-nums opacity-70">{n.confirmations ?? '—'}</td>
                    <td className="px-6 py-3.5 text-right"><StatusPill status={n.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={`${card} p-7`}>
            <h3 className="font-semibold">Integrations in this build</h3>
            <ul className="mt-4 divide-y divide-black/5 text-sm">
              {COMPONENTS.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-4 py-3">
                  <span className="opacity-80">{c.name}</span>
                  <StatusPill status={c.status} />
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-4 rounded-3xl p-7" style={{ background: 'rgba(201,161,74,0.12)' }}>
          <h3 className="text-lg font-semibold">What this build is not</h3>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] opacity-75">
            <li>It does not accept, hold or pay out real funds. Mainnet networks are disabled in code.</li>
            <li>The trading venue is a simulator; its results are labelled “simulated” everywhere they appear.</li>
            <li>It has not been licensed, independently audited or penetration tested. See the production-readiness checklist in the repository.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------- group status */

const GROUP_COMPONENTS = [
  { name: 'BNB Smart Chain, USDT (BEP20)', status: 'Active' },
  { name: 'Ledger, NAV and withdrawal policy', status: 'Implemented' },
  { name: 'Group wallet', status: 'Watch-only' },
  { name: 'Payouts', status: 'Signed by the administrator' },
  { name: 'Membership', status: 'Approved by the administrator' },
];

/** Real-funds counterpart of NetworksAndStatus: the private group's one supported shape (see phase-guard.ts). */
export function GroupStatus() {
  return (
    <section id="networks" className="scroll-mt-8 bg-white/40 py-20 sm:py-28">
      <div className={container}>
        <SectionHeader
          eyebrow="How the group runs"
          title="Real USDT, one network, no keys held by the app."
          intro="Deposits arrive in a single group wallet on BNB Smart Chain. The app only watches that wallet; every payout is signed by the administrator and its transaction is checked on chain before it is settled."
        />
        <div className="mt-12 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className={`${card} p-7`}>
            <h3 className="font-semibold">What is in place</h3>
            <ul className="mt-4 divide-y divide-black/5 text-sm">
              {GROUP_COMPONENTS.map((c) => (
                <li key={c.name} className="flex items-center justify-between gap-4 py-3">
                  <span className="opacity-80">{c.name}</span>
                  <StatusPill status={c.status} />
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-3xl p-7" style={{ background: 'rgba(201,161,74,0.12)' }}>
            <h3 className="text-lg font-semibold">What this is not</h3>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] opacity-75">
              <li>It is not a public offering. Membership is private to the group.</li>
              <li>It is not licensed, independently audited or penetration tested.</li>
              <li>It does not guarantee any return. Real money is involved and you can lose some or all of it.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------- CTA */

export function FinalCta({ signedIn, realFunds }: { signedIn: boolean; realFunds: boolean }) {
  return (
    <section className={`${container} pb-20 sm:pb-28`}>
      <div className="relative overflow-hidden rounded-[32px] px-7 py-14 text-white sm:px-14 sm:py-20" style={{ background: NAVY_FILL }}>
        <div className="max-w-xl">
          <h2 style={{ ...headingStyle, fontSize: 'clamp(1.6rem, 4vw, 2.6rem)' }}>{realFunds ? 'Join the group.' : 'See the ledger for yourself.'}</h2>
          <p className="mt-4 text-[15px] leading-relaxed opacity-85 sm:text-base">
            {realFunds
              ? 'Create an account and the administrator will review your request. Once approved, register your sending wallet to see where to deposit.'
              : 'Open a testnet account, deposit test USDT and follow each entry from deposit to withdrawal. Nothing here has real value.'}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={signedIn ? '/dashboard' : '/register'} className="inline-flex items-center gap-3 rounded-full bg-white px-6 py-3.5 text-sm font-semibold transition hover:brightness-95" style={{ color: 'var(--color-accent)' }}>
              {signedIn ? 'Open your dashboard' : realFunds ? 'Request to join' : 'Create testnet account'}
              <ArrowRightCircle size={18} aria-hidden />
            </Link>
          </div>
        </div>
        <div className="pointer-events-none absolute -bottom-10 -right-10 opacity-15 sm:bottom-auto sm:right-14 sm:top-1/2 sm:-translate-y-1/2" aria-hidden>
          <div className="[--color-text:#ffffff]">
            <LogoMark size={220} />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ----------------------------------------------------------------- footer */

const FOOTER_COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: 'EliteWhale',
    links: [
      { label: 'About', href: '#about' },
      { label: 'Roadmap', href: '#roadmap' },
      { label: 'Upcoming projects', href: '#projects' },
      { label: 'Revenue model', href: '#revenue' },
      { label: 'Support', href: '#support' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Create account', href: '/register' },
      { label: 'Sign in', href: '/login' },
      { label: 'Dashboard', href: '/dashboard' },
    ],
  },
];

export function Footer({ realFunds }: { realFunds: boolean }) {
  return (
    <footer className="relative isolate overflow-hidden" style={{ background: NAVY, color: BEIGE }}>
      <div aria-hidden className="absolute inset-x-0 top-0 h-px" style={{ background: 'linear-gradient(90deg, rgba(217,184,102,0), rgba(217,184,102,0.7), rgba(217,184,102,0))' }} />
      <WavesArt className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-32 w-full text-[#d9b866] opacity-[0.1]" />
      <div className={`${container} grid gap-10 py-14 md:grid-cols-[1.4fr_repeat(2,1fr)]`}>
        <div className="max-w-sm">
          <Link href="/" className="flex w-fit items-center gap-2.5" aria-label="EliteWhale home">
            <LogoMark size={22} />
            <span className="font-semibold tracking-tight">EliteWhale</span>
          </Link>
          <p className="mt-4 text-sm leading-relaxed opacity-65">
            {realFunds
              ? 'A private USDT investment group on BNB Smart Chain, run on an auditable double-entry ledger.'
              : 'An auditable USDT investment ledger, demonstrated on test networks with a simulated trading venue.'}
          </p>
        </div>
        {FOOTER_COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="text-xs font-semibold uppercase tracking-[0.22em] text-[#d9b866]">{col.title}</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="opacity-75 transition hover:text-[#e8cd86] hover:opacity-100">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-[#d9b866]/20">
        <div className={`${container} space-y-2 py-6 text-xs leading-relaxed opacity-60`}>
          <p>© {new Date().getFullYear()} EliteWhale</p>
        </div>
      </div>
    </footer>
  );
}
