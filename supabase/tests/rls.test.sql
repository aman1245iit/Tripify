-- Access-control regression tests (SECURITY.md lock 16). Run: supabase test db
-- Two users: Alice creates a trip; Bob is not a member and must see or change nothing of it.
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-a000-00000000000a', 'alice@test.local', '{}'),
  ('00000000-0000-4000-a000-00000000000b', 'bob@test.local', '{}');

-- Act as Alice and create a trip; keep its id for the later checks.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-00000000000a","role":"authenticated"}', true);
select set_config('test.trip',
  public.create_trip('RLS test', 'Delhi', 'Jaipur', '2026-01-01', '2026-01-05', 'INR')::text, true);

select is((select count(*) from public.trips where id = current_setting('test.trip')::uuid), 1::bigint,
  'member can read own trip');

-- Bob: signed in, not a member.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-00000000000b","role":"authenticated"}', true);

select is((select count(*) from public.trips where id = current_setting('test.trip')::uuid), 0::bigint,
  'non-member cannot read the trip');
select is((select count(*) from public.trip_memberships where trip_id = current_setting('test.trip')::uuid), 0::bigint,
  'non-member cannot read memberships');
select is((select count(*) from public.users where id = '00000000-0000-4000-a000-00000000000a'), 0::bigint,
  'non-member cannot read another user''s profile');
select throws_ok(
  format($$select public.update_trip(%L, 'Hijacked', 'A', 'B', '2026-01-01', '2026-01-02', 'INR')$$, current_setting('test.trip')),
  'forbidden', 'non-member cannot run an Admin function');
select throws_ok(
  format($$select public.get_or_create_invitation(%L)$$, current_setting('test.trip')),
  'forbidden', 'non-member cannot get the invite code');
select throws_ok(
  $$insert into public.trips (name, origin, destination, start_date, end_date, base_currency, created_by)
    values ('x', 'a', 'b', '2026-01-01', '2026-01-02', 'INR', '00000000-0000-4000-a000-00000000000b')$$,
  '42501', null, 'direct table writes are refused');
select throws_ok($$select * from private.ai_usage$$, '42501', null, 'private schema tables are not readable');

update public.users set display_name = 'Hijacked', world = 'aurora', default_world = 'aurora', day_cycle = 'night' where id = '00000000-0000-4000-a000-00000000000a';
reset role;
select is((select display_name from public.users where id = '00000000-0000-4000-a000-00000000000a'), 'alice',
  'cannot rename another user');
select is((select world::text from public.users where id = '00000000-0000-4000-a000-00000000000a'), 'mountain',
  'cannot change another user''s theme');
select is((select default_world::text || '/' || day_cycle::text from public.users where id = '00000000-0000-4000-a000-00000000000a'),
  'mountain/auto', 'cannot change another user''s default theme or day cycle');

-- Signed-out visitor.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select count(*) from public.trips$$, '42501', null, 'anon cannot read trips');
select throws_ok($$select count(*) from public.expenses$$, '42501', null, 'anon cannot read expenses');
select throws_ok(
  $$select public.create_trip('x', 'a', 'b', '2026-01-01', '2026-01-02', 'INR')$$,
  '42501', null, 'anon cannot call functions');

select * from finish();
rollback;
