-- =============================================================================
-- Off-platform balance edits: deposit or correction
-- =============================================================================
-- "Edit total" on a member's admin page records the difference as an
-- 'adjustment' entry, which says nothing about why the balance changed, so
-- none of it counted as the member's deposits (total business and rank self
-- investment showed zero). From now on the administrator says which it is:
--
--   deposit     money the member handed over (new edits record a 'contribution')
--   correction  a fix of an earlier mistake (stays an 'adjustment')
--
-- Edits already recorded are classified once, after the fact, here. Entries
-- stay immutable: a classification is its own row, insert-only and one per
-- entry, so it cannot be changed or removed afterwards. Classifying adds no
-- ledger or memo entry, so daily-return enrolment (which already counts these
-- adjustments) is not affected.
-- =============================================================================

create table public.offchain_entry_purposes (
  entry_id bigint primary key references public.offchain_entries (id),
  purpose text not null check (purpose in ('deposit', 'correction')),
  classified_by uuid not null,
  classified_at timestamptz not null default now()
);

create trigger offchain_entry_purposes_no_update before update or delete on public.offchain_entry_purposes
  for each row execute function private.forbid_mutation();

-- Only balance edits ('adjustment') are classified, and only a raise can be a deposit.
create or replace function private.offchain_entry_purposes_check() returns trigger
language plpgsql as $$
declare
  e record;
begin
  select kind, amount_micro into e from public.offchain_entries where id = new.entry_id;
  if e.kind is distinct from 'adjustment' then
    raise exception 'only a balance edit can be classified' using errcode = 'P0005';
  end if;
  if new.purpose = 'deposit' and e.amount_micro <= 0 then
    raise exception 'a balance decrease cannot be a deposit' using errcode = 'P0005';
  end if;
  return new;
end $$;

create trigger offchain_entry_purposes_check before insert on public.offchain_entry_purposes
  for each row execute function private.offchain_entry_purposes_check();

alter table public.offchain_entry_purposes enable row level security;
revoke all on public.offchain_entry_purposes from anon, authenticated;
create policy backend_all on public.offchain_entry_purposes to app_web, app_worker using (true) with check (true);
grant select on public.offchain_entry_purposes to app_web, app_worker;
grant insert (entry_id, purpose, classified_by) on public.offchain_entry_purposes to app_web;

revoke execute on function private.offchain_entry_purposes_check() from public, anon, authenticated;
grant execute on function private.offchain_entry_purposes_check() to app_web, app_worker;

-- Backfill classification for existing balance edits:
-- Positive adjustments were member deposits handed over offline; decreases were corrections.
insert into public.offchain_entry_purposes (entry_id, purpose, classified_by)
select id,
       case when amount_micro > 0 then 'deposit' else 'correction' end,
       created_by
  from public.offchain_entries
 where kind = 'adjustment'
on conflict (entry_id) do nothing;
