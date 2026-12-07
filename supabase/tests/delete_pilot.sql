-- delete_my_pilot and forget_unused_accounts (20261201120000_delete_my_pilot.sql). Every check prints PASS or FAIL.
\set ON_ERROR_STOP 0
delete from auth.users;   -- start clean: the earlier test files leave pilots behind (everything cascades)
insert into auth.users (id, created_at) values
  ('a0000000-0000-0000-0000-00000000000a', now() - interval '90 days'),   -- A: named pilot
  ('a2000000-0000-0000-0000-0000000000a2', now() - interval '90 days'),   -- A2: second device joined to A
  ('b0000000-0000-0000-0000-00000000000b', now() - interval '90 days'),   -- B: named pilot
  ('c0000000-0000-0000-0000-00000000000c', now() - interval '90 days'),   -- C: old, never named
  ('d0000000-0000-0000-0000-00000000000d', now() - interval '2 days');    -- D: new, never named
insert into auth.users (id, is_anonymous, created_at) values ('e0000000-0000-0000-0000-00000000000e', false, now() - interval '90 days');   -- E: not anonymous
set role authenticated;
set request.uid = 'a0000000-0000-0000-0000-00000000000a';
insert into players (first_name, word, tag) values ('Ollie', 'Puffin', 27);
select send_flights('[{"landed":true,"distance_m":3000}]');
select set_pilot_code('Otter Comet Robin Hare Swift 42');
set request.uid = 'b0000000-0000-0000-0000-00000000000b';
insert into players (first_name, word, tag) values ('Priya', 'Owl', 12);
select send_flights('[{"landed":true,"distance_m":4000}]');
reset role;
insert into devices (device, player_id) values ('a2000000-0000-0000-0000-0000000000a2', 'a0000000-0000-0000-0000-00000000000a');

-- anon cannot call either function; authenticated cannot run the clean-up
set role anon;
select public.delete_my_pilot();
reset role;
set role authenticated; set request.uid = 'c0000000-0000-0000-0000-00000000000c';
select public.forget_unused_accounts();
reset role;
select case when count(*) = 6 then 'PASS nobody removed by refused calls' else 'FAIL refused calls removed accounts' end from auth.users;

-- B deletes B: only B goes
set role authenticated; set request.uid = 'b0000000-0000-0000-0000-00000000000b';
select public.delete_my_pilot();
reset role;
select case when not exists (select 1 from auth.users where id = 'b0000000-0000-0000-0000-00000000000b')
             and not exists (select 1 from players where id = 'b0000000-0000-0000-0000-00000000000b')
             and not exists (select 1 from flights where player_id = 'b0000000-0000-0000-0000-00000000000b')
            then 'PASS B and its flights gone' else 'FAIL B not fully deleted' end;
select case when (select count(*) from players) = 1 and (select count(*) from flights) = 1 and (select count(*) from auth.users) = 5
            then 'PASS A, C, D, E untouched by B' else 'FAIL B deletion touched others' end;

-- clean-up as the scheduler (postgres): only C (old, anonymous, no pilot, no device link)
select case when public.forget_unused_accounts() = 1 then 'PASS clean-up removed one' else 'FAIL clean-up count' end;
select case when not exists (select 1 from auth.users where id = 'c0000000-0000-0000-0000-00000000000c')
             and (select count(*) from auth.users where id in ('a0000000-0000-0000-0000-00000000000a','a2000000-0000-0000-0000-0000000000a2','d0000000-0000-0000-0000-00000000000d','e0000000-0000-0000-0000-00000000000e')) = 4
            then 'PASS clean-up kept named, joined, new and non-anonymous' else 'FAIL clean-up removed the wrong accounts' end;

-- A2 (joined device) deletes the pilot: A, A2, flights, code all go
set role authenticated; set request.uid = 'a2000000-0000-0000-0000-0000000000a2';
select public.delete_my_pilot();
reset role;
select case when (select count(*) from auth.users) = 2 and (select count(*) from players) = 0 and (select count(*) from flights) = 0
             and (select count(*) from pilot_codes) = 0 and (select count(*) from devices) = 0
            then 'PASS joined device deleted the whole pilot' else 'FAIL pilot left behind after delete from joined device' end;
