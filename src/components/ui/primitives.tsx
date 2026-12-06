import clsx from 'clsx';
import Link from 'next/link';
import { Children, type ComponentProps, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PagedTable } from './pagination';
import { tableCls } from './table-styles';
import { pageWindow } from '@/lib/paging';

export function Card({ className, children, ...rest }: ComponentProps<'section'>) {
  return (
    <section
      className={clsx(
        'rounded-[var(--radius-card)] bg-white/75 p-5 shadow-[0_1px_2px_rgba(25,40,55,0.04),0_8px_28px_-12px_rgba(25,40,55,0.12)] ring-1 ring-black/5 backdrop-blur-sm transition-shadow duration-300 hover:shadow-[0_1px_2px_rgba(25,40,55,0.05),0_16px_40px_-14px_rgba(25,40,55,0.18)] sm:p-6',
        className,
      )}
      {...rest}
    >
      {children}
    </section>
  );
}

export function CardHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-fg">
          <span aria-hidden className="h-4 w-1 shrink-0 rounded-full bg-gradient-to-b from-gold-light to-gold" />
          {title}
        </h2>
        {subtitle ? <p className="mt-1 max-w-3xl pl-3 text-xs leading-relaxed text-fg-muted">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-line/70 pb-5">
      <div>
        {eyebrow ? <p className="mb-1 text-xs font-medium uppercase tracking-[0.14em] text-accent">{eyebrow}</p> : null}
        <h1 className="font-heading text-[clamp(1.6rem,3vw,2.2rem)] leading-tight">{title}</h1>
        {description ? <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-fg-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const variants: Record<Variant, string> = {
  primary: 'bg-accent text-white shadow-[0_6px_18px_-6px_rgba(17,37,75,0.55)] hover:bg-accent-strong hover:-translate-y-px disabled:bg-accent/40 disabled:shadow-none disabled:translate-y-0',
  secondary: 'border border-line-strong bg-white text-fg hover:border-accent/60 hover:text-accent disabled:opacity-50',
  ghost: 'text-fg-muted hover:text-fg hover:bg-surface-3',
  danger: 'bg-loss text-white hover:brightness-110 disabled:opacity-50',
};

export function Button({ variant = 'primary', className, ...rest }: ComponentProps<'button'> & { variant?: Variant }) {
  return (
    <button
      className={clsx('inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-all duration-200 active:scale-[0.98] disabled:cursor-not-allowed', variants[variant], className)}
      {...rest}
    />
  );
}

export function ButtonLink({ variant = 'primary', className, ...rest }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={clsx('inline-flex h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-medium transition-all duration-200 active:scale-[0.98]', variants[variant], className)} {...rest} />;
}

export function Field({ label, hint, error, htmlFor, children }: { label: string; hint?: ReactNode; error?: string | null; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-medium uppercase tracking-wider text-fg-muted">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs text-loss">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-fg-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

const inputCls =
  'h-11 w-full rounded-xl border border-line bg-white px-3.5 text-sm text-fg placeholder:text-fg-subtle transition-shadow focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/10 aria-[invalid=true]:border-loss';

export function Input(props: ComponentProps<'input'>) {
  return <input {...props} className={clsx(inputCls, props.className)} />;
}

export function Select(props: ComponentProps<'select'>) {
  return <select {...props} className={clsx(inputCls, 'appearance-none', props.className)} />;
}

export function Textarea(props: ComponentProps<'textarea'>) {
  return <textarea {...props} className={clsx(inputCls, 'h-24 py-2', props.className)} />;
}

export type Tone = 'neutral' | 'info' | 'success' | 'warn' | 'danger' | 'sim';
const tones: Record<Tone, string> = {
  neutral: 'border-line-strong bg-surface-3 text-fg-muted',
  info: 'border-info/30 bg-info/10 text-info',
  success: 'border-gain/30 bg-gain/10 text-gain',
  warn: 'border-warn/30 bg-warn/10 text-warn',
  danger: 'border-loss/30 bg-loss/10 text-loss',
  sim: 'border-sim/40 bg-sim/10 text-sim',
};

export function Badge({ tone = 'neutral', children, title }: { tone?: Tone; children: ReactNode; title?: string }) {
  return (
    <span title={title} className={clsx('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide', tones[tone])}>
      {children}
    </span>
  );
}

export function SimulatedBadge() {
  return (
    <Badge tone="sim" title="Simulated data from a development trading venue or test network. Not actual investment performance.">
      Simulated
    </Badge>
  );
}

export function Notice({ tone = 'info', title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  const border = { neutral: 'border-line', info: 'border-info/40', success: 'border-gain/40', warn: 'border-warn/40', danger: 'border-loss/40', sim: 'border-sim/40' }[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={clsx('rounded-2xl border bg-white/80 px-4 py-3 text-sm', border)}>
      {title ? <p className="mb-0.5 font-medium text-fg">{title}</p> : null}
      <div className="text-fg-muted">{children}</div>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface-2/60 px-6 py-10 text-center">
      <p className="text-sm font-medium text-fg">{title}</p>
      {children ? <div className="mt-1 max-w-sm text-sm text-fg-muted">{children}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('animate-pulse rounded-md bg-surface-3/70', className)} />;
}

/**
 * A data table. Give `pageSize` for lists that grow: with more rows than that, the rows are paged in
 * the browser (rows must be plain `<tr>` children). Give `limit` when the query caps the rows, so a
 * full list reads "of the latest N" rather than claiming N is the total.
 */
export function Table({ head, children, empty, pageSize, noun, limit }: { head: ReactNode[]; children: ReactNode; empty?: ReactNode; pageSize?: number; noun?: string; limit?: number }) {
  const rows = Children.toArray(children);
  if (pageSize && rows.length > pageSize) return <PagedTable head={head} rows={rows} pageSize={pageSize} noun={noun} limit={limit} />;
  if (!rows.length && empty) return <>{empty}</>;
  return (
    <div className={tableCls.wrap}>
      <table className={tableCls.table}>
        <thead>
          <tr className={tableCls.headRow}>
            {head.map((h, i) => (
              <th key={i} scope="col" className={tableCls.th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={tableCls.body}>{rows}</tbody>
      </table>
    </div>
  );
}

const pagerBtn = 'inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors';

/**
 * Pager for lists paged on the server through the URL. Give `pages` and `href` for numbered pages,
 * or only `prevHref` / `nextHref` for cursor paging.
 */
export function PagerLinks({
  summary,
  page,
  pages,
  href,
  prevHref,
  nextHref,
  prevLabel = 'Previous',
  nextLabel = 'Next',
}: {
  summary?: ReactNode;
  page?: number;
  pages?: number;
  href?: (page: number) => string;
  prevHref?: string | null;
  nextHref?: string | null;
  prevLabel?: string;
  nextLabel?: string;
}) {
  const numbered = page !== undefined && pages !== undefined && href;
  const prev = numbered ? (page > 1 ? href(page - 1) : null) : prevHref;
  const next = numbered ? (page < pages ? href(page + 1) : null) : nextHref;
  if (!summary && !prev && !next) return null;
  const edge = (to: string | null | undefined, label: string, dir: 'prev' | 'next') => {
    const inner =
      dir === 'prev' ? (
        <>
          <ChevronLeft size={15} aria-hidden /> {label}
        </>
      ) : (
        <>
          {label} <ChevronRight size={15} aria-hidden />
        </>
      );
    return to ? (
      <Link href={to} className={clsx(pagerBtn, 'gap-1 border border-line bg-white px-3 text-fg-muted hover:border-accent/50 hover:text-accent')}>
        {inner}
      </Link>
    ) : (
      <span aria-disabled className={clsx(pagerBtn, 'gap-1 border border-line px-3 text-fg-subtle opacity-50')}>
        {inner}
      </span>
    );
  };
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-fg-muted">
      <span className="num">{summary}</span>
      {prev || next ? (
        <nav className="flex items-center gap-1" aria-label="Pages">
          {edge(prev, prevLabel, 'prev')}
          {numbered && pages > 1
            ? pageWindow(page, pages).map((p, i) =>
                p === null ? (
                  <span key={`gap-${i}`} className="px-1 text-fg-subtle" aria-hidden>
                    …
                  </span>
                ) : (
                  <Link
                    key={p}
                    href={href(p)}
                    aria-current={p === page ? 'page' : undefined}
                    className={clsx(pagerBtn, p === page ? 'bg-accent text-white' : 'text-fg-muted hover:bg-surface-3 hover:text-fg')}
                  >
                    {p}
                  </Link>
                ),
              )
            : null}
          {edge(next, nextLabel, 'next')}
        </nav>
      ) : null}
    </div>
  );
}

export function Td({ className, ...rest }: ComponentProps<'td'>) {
  return <td className={clsx('px-3.5 py-3 align-middle', className)} {...rest} />;
}

export function Mono({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={clsx('font-mono text-xs text-fg-muted', className)}>{children}</span>;
}

export function shortHash(h: string | null | undefined, n = 8): string {
  if (!h) return '—';
  const s = h.replace(/^sim:/, '');
  return s.length > 2 * n + 2 ? `${s.slice(0, n + 2)}…${s.slice(-n)}` : s;
}
