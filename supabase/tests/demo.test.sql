-- "Try the demo" (DECISIONS "Demo trip"): create_demo_trip. Run: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email, raw_user_meta_data, is_anonymous) values
  ('00000000-0000-4000-a000-0000000000d1', null, '{}', true),
  ('00000000-0000-4000-a000-0000000000d2', 'erin@test.local', '{}', false);

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-a000-0000000000d1","role":"authenticated","is_anonymous":true}', true);

create temp table demo as select public.create_demo_trip() as trip_id;

select is(public.create_demo_trip(), (select trip_id from demo), 'a guest gets one demo trip, not two');
select is((select count(*)::int from public.trip_memberships where trip_id = (select trip_id from demo)), 4,
  'the guest sees all four travellers (RLS)');
select is((select count(*)::int from public.route_segments where trip_id = (select trip_id from demo) and mode is not null), 4,
  'every leg of the five-stop route has a travel mode');

-- Every share sums to its expense, and every person charged was on the trip at that moment.
select is((select count(*)::int from public.expenses x where x.trip_id = (select trip_id from demo)
  and x.base_amount <> (select sum(a.base_amount) from public.expense_allocations a where a.expense_id = x.id)), 0,
  'shares add up to each expense');
select is((select count(*)::int from public.expense_allocations a
  join public.expenses x on x.id = a.expense_id
  where x.trip_id = (select trip_id from demo) and not exists (
    select 1 from public.trip_memberships m where m.trip_id = x.trip_id and m.user_id = a.user_id
      and m.joined_at <= x.occurred_at and (m.left_at is null or x.occurred_at < m.left_at))), 0,
  'late joiner and early leaver are only charged for their time on the trip');

-- Balances: net = paid - share + sent - received, actual expenses only (ordered by user id:
-- Riya, Karan, Neha, then the guest).
select results_eq($$
  select (
    coalesce((select sum(x.base_amount) from public.expenses x
      where x.trip_id = m.trip_id and x.status = 'actual' and x.payer_id = m.user_id), 0)
    - coalesce((select sum(a.base_amount) from public.expense_allocations a join public.expenses x on x.id = a.expense_id
      where x.trip_id = m.trip_id and x.status = 'actual' and a.user_id = m.user_id), 0)
    + coalesce((select sum(t.amount) from public.settlement_transfers t where t.trip_id = m.trip_id and t.from_user = m.user_id), 0)
    - coalesce((select sum(t.amount) from public.settlement_transfers t where t.trip_id = m.trip_id and t.to_user = m.user_id), 0)
  )::bigint
  from public.trip_memberships m where m.trip_id = (select trip_id from demo) order by m.user_id
$$, $$values (0::bigint), (-282000::bigint), (38000::bigint), (244000::bigint)$$,
  'balances: Riya settled, Karan owes 2,820, Neha and the guest are owed');

select is((select sum(base_amount)::bigint from public.expenses
  where trip_id = (select trip_id from demo) and status = 'actual'), 2896000::bigint,
  'actual spending totals 28,960; the planned dinner is left out');

select is((select display_name from public.users where id = '00000000-0000-4000-a000-0000000000d1'),
  'You (demo guest)', 'the guest is named so they can find themselves');

-- Full accounts and signed-out visitors cannot create demo trips.
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-a000-0000000000d2","role":"authenticated","is_anonymous":false}', true);
select throws_ok($$select public.create_demo_trip()$$, 'demo_only', 'only guests get a demo trip');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select public.create_demo_trip()$$, '42501', null, 'signed-out visitors cannot call it');

select * from finish();
rollback;
