-- =============================================================================
-- Start new member / referral ids from EW-5003 while preserving existing ids.
-- =============================================================================

alter table public.user_profiles drop constraint user_profiles_member_code_format;
alter table public.user_profiles add constraint user_profiles_member_code_format check (member_code ~ '^EW-[0-9]{4,}$');

create or replace function private.assign_member_code() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.member_code := 'EW-' || nextval('private.member_code_seq')::text;
  return new;
end $$;

select setval(
  'private.member_code_seq',
  greatest(5002, (select coalesce(last_value, 0) from private.member_code_seq)),
  true
);
