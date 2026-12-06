'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { motion } from 'framer-motion';
import {
  Briefcase,
  ArrowLeftRight,
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpenCheck,
  CalendarClock,
  Gift,
  Network,
  Trophy,
  Vault,
  Gauge,
  KeyRound,
  LifeBuoy,
  Landmark,
  LayoutDashboard,
  LineChart,
  ScrollText,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';

/** Icons by name, so server components can pick one without passing a component across the boundary. */
export const NAV_ICONS = {
  overview: LayoutDashboard,
  portfolio: LineChart,
  deposit: ArrowDownToLine,
  withdraw: ArrowUpFromLine,
  transactions: ArrowLeftRight,
  profile: UserRound,
  security: KeyRound,
  console: Gauge,
  users: Users,
  approvals: UserCheck,
  referrals: Gift,
  rewards: Trophy,
  matching: Network,
  business: Briefcase,
  rewardTreasury: Vault,
  trading: LineChart,
  treasury: Landmark,
  compliance: ShieldCheck,
  audit: ScrollText,
  ledger: BookOpenCheck,
  returns: CalendarClock,
  compounding: TrendingUp,
  support: LifeBuoy,
} satisfies Record<string, LucideIcon>;
export type NavIcon = keyof typeof NAV_ICONS;

export type NavItem = { href: string; label: string; icon: NavIcon };
export type NavSection = { title?: string; items: NavItem[] };

function matches(path: string, href: string) {
  return path === href || path.startsWith(href + '/');
}

/**
 * The one nav item to highlight: the longest href that matches the path, so `/settings/security`
 * highlights Security and not also Profile.
 */
export function activeHref(path: string, hrefs: string[]): string | undefined {
  return hrefs.filter((h) => matches(path, h)).sort((a, b) => b.length - a.length)[0];
}

export function NavLink({ href, icon, active, children, onNavigate }: { href: string; icon?: NavIcon; active: boolean; children: ReactNode; onNavigate?: () => void }) {
  const Icon = icon ? NAV_ICONS[icon] : null;
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={clsx('group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors', active ? 'text-accent' : 'text-fg-muted hover:text-fg')}
    >
      {active ? <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-accent/10" transition={{ type: 'spring', stiffness: 420, damping: 34 }} /> : null}
      {Icon ? <Icon size={17} aria-hidden className="relative shrink-0 transition-transform group-hover:scale-110" /> : null}
      <span className="relative truncate">{children}</span>
    </Link>
  );
}

/** Grouped navigation, shared by the desktop sidebar and the mobile drawer. */
export function NavSections({ sections, label, onNavigate }: { sections: NavSection[]; label: string; onNavigate?: () => void }) {
  const path = usePathname();
  const active = activeHref(
    path,
    sections.flatMap((s) => s.items.map((i) => i.href)),
  );
  return (
    <nav aria-label={label} className="space-y-4">
      {sections.map((s, i) => (
        <div key={s.title ?? i}>
          {s.title ? <p className="mb-1 px-3 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{s.title}</p> : null}
          <div className="space-y-0.5">
            {s.items.map((n) => (
              <NavLink key={n.href} href={n.href} icon={n.icon} active={n.href === active} onNavigate={onNavigate}>
                {n.label}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}
