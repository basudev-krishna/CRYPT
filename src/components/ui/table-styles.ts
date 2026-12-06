/** Class names shared by the server `Table` and the client `PagedTable`, so paged and unpaged tables look the same. */
export const tableCls = {
  wrap: 'overflow-x-auto rounded-2xl ring-1 ring-line/70',
  table: 'w-full min-w-[640px] text-left text-sm',
  headRow: 'bg-surface-2 text-[11px] uppercase tracking-wider text-fg-subtle',
  th: 'whitespace-nowrap border-b border-line px-3.5 py-2.5 font-semibold first:pl-4 last:pr-4',
  body: 'divide-y divide-line/60 bg-white/60 [&>tr]:transition-colors [&>tr:hover]:bg-accent/[0.035] [&>tr>td:first-child]:pl-4 [&>tr>td:last-child]:pr-4',
};
