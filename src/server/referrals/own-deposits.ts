/**
 * One row per member with lifetime own deposits (`user_id`, `amt`, 18-dp
 * fixed): credited on the platform (own deposit or an admin assignment /
 * distribution of a group-wallet receipt) plus contributions handed to the
 * team offline. Reversed entries don't count, and offline money later moved
 * on-platform is counted once (as the offline contribution). Shared with rank
 * "self investment" and the info-only total business (business.ts) so both
 * always agree on what a member deposited.
 */
export const OWN_DEPOSITS_SQL = `
  select user_id, sum(amt) as amt from (
    select a.user_id, (l.amount * (10::numeric ^ (18 - t.decimals)))::numeric(78,0) as amt
      from public.journal_lines l
      join public.ledger_accounts a on a.id = l.account_id and a.purpose = 'user_cash'
      join public.journal_entries e on e.id = l.entry_id
      join public.supported_tokens t on t.id = l.token_id
     where l.direction = 'C' and e.event_type in ('deposit_credit', 'deposit_allocated')
       and not exists (select 1 from public.journal_entries r where r.reverses_entry_id = e.id)
       and not (e.source_type = 'allocation'
                and exists (select 1 from public.offchain_entries o where o.allocation_id::text = e.source_id and o.kind = 'moved_to_platform'))
    union all
    select h.user_id, (o.amount_micro * (10::numeric ^ 12))::numeric(78,0)
      from public.offchain_entries o join public.offchain_holders h on h.id = o.holder_id
     where o.kind = 'contribution' and h.user_id is not null
       and not exists (select 1 from public.offchain_entries r where r.reverses_entry_id = o.id)
  ) x group by user_id`;
