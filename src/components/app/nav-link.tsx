'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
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
      className={clsx(
        'flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors',
        active ? 'bg-accent/10 font-medium text-accent' : 'text-fg-muted hover:bg-surface-3 hover:text-fg',
      )}
    >
      {Icon ? <Icon size={16} aria-hidden className="shrink-0" /> : null}
      <span className="truncate">{children}</span>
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
    <nav aria-label={label} className="space-y-5">
      {sections.map((s, i) => (
        <div key={s.title ?? i}>
          {s.title ? <p className="mb-1 px-2.5 text-[11px] font-medium uppercase tracking-wider text-fg-subtle">{s.title}</p> : null}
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
