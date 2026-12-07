-- 2026-12-01 beta: "Delete my pilot" in the game (Apple guideline 5.1.1(v): in-app account deletion) and a weekly
-- clean-up of anonymous accounts that never made a pilot.
-- Everything a pilot owns hangs off auth.users by ON DELETE CASCADE: players.id -> auth.users, and devices, flights,
-- flights_rejected, player_saves, pilot_codes, code_attempts -> players. So deleting the auth users removes it all.
-- NOT APPLIED until Oliver's go (live database). Tests: supabase/tests/delete_pilot.sql.
begin;

-- Deletes the signed-in pilot: its first account (players.id), every device that joined it, and the caller.
-- Only ever acts on auth.uid(): nobody can delete another pilot.
create or replace function public.delete_my_pilot() returns void
  language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); p uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  p := public.my_player();
  delete from auth.users where id = me or id = p or id in (select device from public.devices where player_id = p);
end $$;
revoke all on function public.delete_my_pilot() from public, anon;
grant execute on function public.delete_my_pilot() to authenticated;

-- Anonymous accounts older than 30 days with no pilot and not joined to one hold no game data (every table keys
-- on players). A device whose account is removed signs in again on its own (src/online.js session()).
create or replace function public.forget_unused_accounts() returns integer
  language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  delete from auth.users u
   where u.is_anonymous and u.created_at < now() - interval '30 days'
     and not exists (select 1 from public.players where id = u.id)
     and not exists (select 1 from public.devices where device = u.id);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.forget_unused_accounts() from public, anon, authenticated;

commit;

-- Weekly, Sunday 03:17 UTC. pg_cron exists on Supabase, not in the plain Postgres the tests use.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
    perform cron.schedule('forget-unused-accounts', '17 3 * * 0', 'select public.forget_unused_accounts()');
  end if;
end $$;
