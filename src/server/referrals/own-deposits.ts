import type { Db } from '../db-core';
import { purposesAvailable } from '../offchain/holdings';

/**
 * One row per member with lifetime own deposits (`user_id`, `amt`, 18-dp
 * fixed): credited on the platform (own deposit or an admin assignment /
 * distribution of a group-wallet receipt) plus money handed to the team
 * offline. Reversed entries don't count, and offline money later moved
 * on-platform is counted once (as the offline deposit). Shared with rank
 * "self investment" and the info-only total business (business.ts) so both
 * always agree on what a member deposited.
 *
 * Offline deposits are contributions plus balance edits the administrator
 * marked as a deposit; balance decreases marked as a correction take back
 * from them (they undo money recorded by mistake), never below zero. Edits
 * not yet marked don't count. `withPurposes` is false until migration
 * 20261122000100 is applied: then only contributions count.
 */
export function ownDepositsSql(withPurposes: boolean): string {
  const edits = withPurposes
    ? `union all
          select o.holder_id, o.amount_micro from public.offchain_entries o
            left join public.offchain_entry_purposes p on p.entry_id = o.id
           where o.kind = 'adjustment' and (coalesce(p.purpose, 'deposit') = 'deposit' or (p.purpose = 'correction' and o.amount_micro < 0))
             and not exists (select 1 from public.offchain_entries r where r.reverses_entry_id = o.id)`
    : `union all
          select o.holder_id, o.amount_micro from public.offchain_entries o
           where o.kind = 'adjustment'
             and not exists (select 1 from public.offchain_entries r where r.reverses_entry_id = o.id)`;
  return `
  select user_id, sum(amt) as amt from (
    select a.user_id, (l.amount * (10::numeric ^ (18 - t.decimals)))::numeric(78,0) as amt
      from public.journal_lines l
      join public.ledger_accounts a on a.id = l.account_id and a.purpose = 'user_cash'
      join public.journal_entries e on e.id = l.entry_id
      join public.supported_tokens t on t.id = l.token_id
     where l.direction = 'C'
       and (e.event_type in ('deposit_credit', 'deposit_allocated')
            or (e.event_type = 'manual_adjustment'
                and exists (select 1 from public.manual_adjustments m
                             where m.entry_id = e.id and m.direction = 'credit' and m.reverses_adjustment_id is null
                               and not exists (select 1 from public.manual_adjustments x where x.reverses_adjustment_id = m.id and x.status in ('pending', 'posted')))))
       and not exists (select 1 from public.journal_entries r where r.reverses_entry_id = e.id)
       and not (e.source_type = 'allocation'
                and exists (select 1 from public.offchain_entries o where o.allocation_id::text = e.source_id and o.kind = 'moved_to_platform'))
    union all
    select h.user_id, (greatest(sum(x.amount_micro), 0) * (10::numeric ^ 12))::numeric(78,0)
      from (select o.holder_id, o.amount_micro from public.offchain_entries o
             where o.kind = 'contribution'
               and not exists (select 1 from public.offchain_entries r where r.reverses_entry_id = o.id)
          ${edits}) x
      join public.offchain_holders h on h.id = x.holder_id
     where h.user_id is not null
     group by h.user_id
  ) x group by user_id`;
}

/** The own-deposits query for this database (see ownDepositsSql). */
export async function ownDepositsQuery(db: Db): Promise<string> {
  return ownDepositsSql(await purposesAvailable(db));
}
