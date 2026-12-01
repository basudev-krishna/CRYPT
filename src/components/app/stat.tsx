import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/primitives';

/** A labelled figure. `emphasis` marks the one number a page leads with: larger, with an accent edge. */
export function Stat({
  label,
  value,
  sub,
  badge,
  icon: Icon,
  emphasis = false,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  badge?: ReactNode;
  icon?: LucideIcon;
  emphasis?: boolean;
}) {
  return (
    <Card className={clsx('h-full', emphasis && 'border-accent/30 bg-accent/[0.03]')}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-[13px] text-fg-muted">
          {Icon ? <Icon size={15} aria-hidden className={emphasis ? 'text-accent' : 'text-fg-subtle'} /> : null}
          {label}
        </p>
        {badge}
      </div>
      <p className={clsx('num mt-2 font-semibold tracking-tight', emphasis ? 'text-3xl' : 'text-2xl')}>{value}</p>
      {sub ? <div className="mt-1 text-xs text-fg-muted">{sub}</div> : null}
    </Card>
  );
}
