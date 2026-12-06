'use client';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import { pageWindow } from '@/lib/paging';
import { tableCls } from './table-styles';

const SIZES = [10, 25, 50, 100];

const btn = 'inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-medium transition-colors';

export function PagerControls({
  page,
  pages,
  onPage,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
}) {
  return (
    <nav className="flex items-center gap-1" aria-label="Pages">
      <button type="button" className={clsx(btn, 'text-fg-muted hover:bg-surface-3 hover:text-fg disabled:pointer-events-none disabled:opacity-40')} onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
        <ChevronLeft size={16} aria-hidden />
      </button>
      {pageWindow(page, pages).map((p, i) =>
        p === null ? (
          <span key={`gap-${i}`} className="px-1 text-xs text-fg-subtle" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onPage(p)}
            aria-current={p === page ? 'page' : undefined}
            className={clsx(btn, p === page ? 'bg-accent text-white shadow-[0_4px_12px_-4px_rgba(17,37,75,0.6)]' : 'text-fg-muted hover:bg-surface-3 hover:text-fg')}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className={clsx(btn, 'text-fg-muted hover:bg-surface-3 hover:text-fg disabled:pointer-events-none disabled:opacity-40')} onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page">
        <ChevronRight size={16} aria-hidden />
      </button>
    </nav>
  );
}

/**
 * A table whose rows are rendered on the server and paged in the browser. `Table` switches to this
 * when it is given a `pageSize` and has more rows than that.
 */
export function PagedTable({ head, rows, pageSize, noun = 'rows', limit }: { head: ReactNode[]; rows: ReactNode[]; pageSize: number; noun?: string; limit?: number }) {
  const [size, setSize] = useState(pageSize);
  const [page, setPage] = useState(1);
  const top = useRef<HTMLDivElement>(null);
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(page, pages);

  // `current` clamps a page left past the end when a refresh removes rows.
  const go = (p: number) => {
    setPage(Math.min(Math.max(p, 1), pages));
    const el = top.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const from = (current - 1) * size;
  const visible = rows.slice(from, from + size);

  return (
    <div ref={top} className="scroll-mt-20">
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
          <tbody className={tableCls.body}>{visible}</tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-fg-muted">
        <div className="flex items-center gap-3">
          <span className="num">
            Showing <span className="font-medium text-fg">{from + 1}–{from + visible.length}</span> {limit !== undefined && total >= limit ? 'of the latest' : 'of'} <span className="font-medium text-fg">{total}</span> {noun}
          </span>
          <label className="flex items-center gap-1.5">
            <span className="hidden sm:inline">Per page</span>
            <select
              value={size}
              onChange={(e) => {
                setSize(Number(e.target.value));
                setPage(1);
              }}
              className="h-8 rounded-lg border border-line bg-white px-2 text-xs text-fg focus:border-accent focus:outline-none"
            >
              {[...new Set([...SIZES, pageSize])].sort((a, b) => a - b).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
        {pages > 1 ? <PagerControls page={current} pages={pages} onPage={go} /> : null}
      </div>
    </div>
  );
}
