-- =============================================================================
-- Matching bonus: include daily trading returns in reward base earnings
-- =============================================================================
-- In d.pdf (page 10), matching bonus is earned on the team's trading activity
-- (10 levels: 5%, 5%, 4%, 4%, 4%, 3%, 3%, 3%, 2%, 1% with min $50 left/right).
-- Daily returns from trading (return_payable) are the team's trading activity earnings.
-- =============================================================================

create or replace view public.reward_base_earnings as
select e.id as entry_id,
       a.user_id,
       l.token_id,
       (case when l.direction = 'C' then l.amount else -l.amount end)::numeric(78,0) as amount_base,
       -- 18-decimal fixed point, so amounts in different stablecoins add up.
       ((case when l.direction = 'C' then l.amount else -l.amount end) * (10::numeric ^ (18 - t.decimals)))::numeric(78,0) as amount_fixed,
       e.event_type,
       e.posted_at
  from public.journal_entries e
  join public.journal_lines l on l.entry_id = e.id
  join public.ledger_accounts a on a.id = l.account_id
  join public.supported_tokens t on t.id = l.token_id
 where (
   -- Operator reward fund earnings (referral rewards, bonuses for work)
   (exists (select 1 from public.journal_lines f join public.ledger_accounts fa on fa.id = f.account_id
             where f.entry_id = e.id and fa.purpose = 'referral_reward_fund')
    and a.purpose = 'user_cash'
    and e.event_type <> 'program_reward'
    and not (e.event_type = 'reversal'
             and exists (select 1 from public.journal_entries o where o.id = e.reverses_entry_id and o.event_type = 'program_reward')))
   or
   -- Trading activity returns (daily return payable from trading operations)
   (e.event_type = 'return_payable' and a.purpose = 'return_payable' and l.direction = 'C')
 );

revoke all on public.reward_base_earnings from public, anon, authenticated;
grant select on public.reward_base_earnings to app_web, app_worker;
