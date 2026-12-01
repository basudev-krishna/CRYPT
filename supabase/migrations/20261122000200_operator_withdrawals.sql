-- =============================================================================
-- Operator withdrawals: operator money taken back out of the group wallet
-- =============================================================================
-- The group wallet is watch-only: the administrator signs transfers out of it
-- in their own wallet app. A payout to a member is matched to its withdrawal
-- (manual_payouts); anything else leaving the wallet (a test transfer sent
-- back, operator money moved elsewhere) had no record, so reconciliation saw
-- the chain lower than the ledger and paused withdrawals, rightly.
--
-- An operator withdrawal records such a transfer against the operator float,
-- the operator's own money received in the wallet:
--
--   D operator_float   C treasury_hot
--
-- The web role records it only after reading the transaction on chain (it
-- must move the token out of the group wallet, for the stated amount and
-- destination); the worker posts it only while the float covers it, so member
-- money can never be booked out this way. One record per transfer (tx hash +
-- log index), immutable apart from its status.
-- =============================================================================

create table public.operator_withdrawals (
  id                uuid primary key default gen_random_uuid(),
  network_id        smallint not null references public.supported_networks (id),
  token_id          smallint not null references public.supported_tokens (id),
  treasury_wallet_id integer not null references public.treasury_wallets (id),
  tx_hash           text not null,
  log_index         integer not null check (log_index >= 0),
  destination       text not null,
  amount_base       numeric(78,0) not null check (amount_base > 0),
  reason            text not null check (char_length(btrim(reason)) >= 10),
  created_by        uuid not null references auth.users (id),
  created_at        timestamptz not null default now(),
  status            text not null default 'pending' check (status in ('pending', 'posted', 'cancelled')),
  entry_id          bigint unique references public.journal_entries (id),
  posted_at         timestamptz,
  error             text,
  unique (network_id, tx_hash, log_index),
  constraint posted_has_entry check ((status = 'posted') = (entry_id is not null and posted_at is not null))
);
create index operator_withdrawals_pending_idx on public.operator_withdrawals (created_at) where status = 'pending';

create or replace function private.operator_withdrawals_guard() returns trigger
language plpgsql as $$
begin
  if new.network_id <> old.network_id or new.token_id <> old.token_id or new.treasury_wallet_id <> old.treasury_wallet_id
     or new.tx_hash <> old.tx_hash or new.log_index <> old.log_index or new.destination <> old.destination
     or new.amount_base <> old.amount_base or new.reason <> old.reason or new.created_by <> old.created_by then
    raise exception 'operator withdrawals are immutable apart from their status' using errcode = 'P0005';
  end if;
  if old.status <> 'pending' then
    raise exception 'operator withdrawal % is already %', old.id, old.status using errcode = 'P0005';
  end if;
  if pg_has_role(session_user, 'app_web', 'member') and not pg_has_role(session_user, 'app_worker', 'member') and new.status <> 'cancelled' then
    raise exception 'only a pending operator withdrawal can be cancelled' using errcode = 'P0005';
  end if;
  return new;
end $$;
create trigger operator_withdrawals_guard before update on public.operator_withdrawals
  for each row execute function private.operator_withdrawals_guard();
create trigger operator_withdrawals_no_delete before delete on public.operator_withdrawals
  for each row execute function private.forbid_mutation();

alter table public.operator_withdrawals enable row level security;
revoke all on public.operator_withdrawals from anon, authenticated;
create policy backend_all on public.operator_withdrawals to app_web, app_worker using (true) with check (true);

grant select on public.operator_withdrawals to app_web, app_worker;
grant insert (network_id, token_id, treasury_wallet_id, tx_hash, log_index, destination, amount_base, reason, created_by)
  on public.operator_withdrawals to app_web;
grant update (status, error) on public.operator_withdrawals to app_web; -- cancelling a pending one
grant update (status, entry_id, posted_at, error) on public.operator_withdrawals to app_worker;

revoke execute on function private.operator_withdrawals_guard() from public, anon, authenticated;
grant execute on function private.operator_withdrawals_guard() to app_web, app_worker;
