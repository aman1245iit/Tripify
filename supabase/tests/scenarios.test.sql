-- Evaluation edge cases, run against the real functions. Run: supabase test db
-- People: Asha (Admin), Bala (whole trip), Chitra (joins mid-trip), Dev (leaves early).
-- Timeline (N = now): Asha, Bala, Dev join N-10d; Dev leaves N-4d; Chitra joins N-2d.
begin;
create extension if not exists pgtap with schema extensions;
select plan(28);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-b000-00000000000a', 'asha@test.local', '{}'),
  ('00000000-0000-4000-b000-00000000000b', 'bala@test.local', '{}'),
  ('00000000-0000-4000-b000-00000000000c', 'chitra@test.local', '{}'),
  ('00000000-0000-4000-b000-00000000000d', 'dev@test.local', '{}');

-- Act as a person: as_user('a') .. as_user('d').
create function pg_temp.as_user(p text) returns void language sql as $$
  select set_config('request.jwt.claims',
    format('{"sub":"00000000-0000-4000-b000-00000000000%s","role":"authenticated"}', p), true);
$$;
create function pg_temp.uid(p text) returns uuid language sql as $$
  select format('00000000-0000-4000-b000-00000000000%s', p)::uuid;
$$;
-- An INR expense; p_split is {"a": 334, "b": 333, ...} in paise; p_override marks everyone as an override.
create function pg_temp.exp(p_at interval, p_payer text, p_amount bigint, p_split jsonb, p_override boolean default false)
returns jsonb language sql as $$
  select jsonb_build_object(
    'title', 'Test', 'category', 'food', 'occurred_at', now() - p_at,
    'payer_id', pg_temp.uid(p_payer), 'payer_override', false,
    'amount', p_amount, 'currency', 'INR', 'base_amount', p_amount,
    'split_method', 'exact', 'status', 'actual',
    'allocations', (select jsonb_agg(jsonb_build_object(
      'user_id', pg_temp.uid(k), 'amount', v::bigint, 'base_amount', v::bigint, 'override', p_override))
      from jsonb_each_text(p_split) as s(k, v)));
$$;
-- Net per person over the given expenses: paid - share (what the balances page computes).
create function pg_temp.net(p_ids uuid[], p text) returns bigint language sql as $$
  select coalesce((select sum(base_amount) from public.expenses where id = any (p_ids) and payer_id = pg_temp.uid(p)), 0)
       - coalesce((select sum(base_amount) from public.expense_allocations where expense_id = any (p_ids) and user_id = pg_temp.uid(p)), 0);
$$;

set local role authenticated;

-- Setup: trip, invite, joins, then the Admin backdates the timeline.
select pg_temp.as_user('a');
select set_config('test.trip', public.create_trip('Rajasthan', 'Delhi', 'Jaipur', '2026-11-20', '2026-12-10', 'INR')::text, true);
select set_config('test.code', public.get_or_create_invitation(current_setting('test.trip')::uuid), true);
select pg_temp.as_user('b'); select public.join_trip(current_setting('test.code'));
select pg_temp.as_user('c'); select public.join_trip(current_setting('test.code'));
select pg_temp.as_user('d'); select public.join_trip(current_setting('test.code'));
select pg_temp.as_user('a');
select public.edit_membership_times(m.id, now() - interval '10 days',
  case m.user_id when pg_temp.uid('d') then now() - interval '4 days' end)
from public.trip_memberships m
where m.trip_id = current_setting('test.trip')::uuid and m.user_id <> pg_temp.uid('c');
select public.edit_membership_times(m.id, now() - interval '2 days', null)
from public.trip_memberships m
where m.trip_id = current_setting('test.trip')::uuid and m.user_id = pg_temp.uid('c');

-- 1. Person joins mid-trip ------------------------------------------------------
select lives_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('5 days', 'a', 1000, '{"a":334,"b":333,"d":333}'))$$, current_setting('test.trip')),
  'mid-trip: expense before Chitra joined, split among those present');
select throws_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('5 days', 'a', 1000, '{"a":250,"b":250,"c":250,"d":250}'))$$, current_setting('test.trip')),
  'ineligible_participant', 'mid-trip: Chitra cannot be charged for an earlier expense by default');
select pg_temp.as_user('b');
select throws_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('5 days', 'b', 1000, '{"b":500,"c":500}', true))$$, current_setting('test.trip')),
  'ineligible_participant', 'mid-trip: a non-Admin cannot include her for an earlier expense');
select pg_temp.as_user('a');
select set_config('test.e_override', public.create_expense(current_setting('test.trip')::uuid, gen_random_uuid(),
  pg_temp.exp('5 days', 'a', 1000, '{"a":500,"c":500}', true))::text, true);
select ok((select eligibility_override from public.expense_allocations
  where expense_id = current_setting('test.e_override')::uuid and user_id = pg_temp.uid('c')),
  'mid-trip: an Admin can explicitly include her, recorded as an override');
select lives_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('1 day', 'a', 900, '{"a":300,"b":300,"c":300}'))$$, current_setting('test.trip')),
  'mid-trip: she is charged for expenses after she joined');

-- 2. Person leaves early ----------------------------------------------------------
select throws_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('1 day', 'a', 1000, '{"a":250,"b":250,"c":250,"d":250}'))$$, current_setting('test.trip')),
  'ineligible_participant', 'leaves early: Dev cannot be charged after he left');
select throws_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('1 day', 'd', 1000, '{"a":500,"b":500}'))$$, current_setting('test.trip')),
  'ineligible_participant', 'leaves early: Dev cannot be the payer after he left');
select pg_temp.as_user('d');
select throws_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('5 days', 'd', 1000, '{"d":1000}'))$$, current_setting('test.trip')),
  'not_member', 'leaves early: Dev can no longer add expenses');
select pg_temp.as_user('a');
select lives_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('6 days', 'd', 600, '{"a":200,"b":200,"d":200}'))$$, current_setting('test.trip')),
  'leaves early: expenses from his time on the trip still count');

-- 3. Split among only some people -------------------------------------------------
select set_config('test.e_sub', public.create_expense(current_setting('test.trip')::uuid, gen_random_uuid(),
  pg_temp.exp('1 day', 'b', 800, '{"b":400,"c":400}'))::text, true);
select is((select count(*) from public.expense_allocations where expense_id = current_setting('test.e_sub')::uuid),
  2::bigint, 'subset: only the two chosen people have a share');
select is(pg_temp.net(array[current_setting('test.e_sub')::uuid], 'a'), 0::bigint,
  'subset: someone outside the split is unaffected');

-- 4. Payer is part of the split ---------------------------------------------------
select set_config('test.e_self', public.create_expense(current_setting('test.trip')::uuid, gen_random_uuid(),
  pg_temp.exp('1 day', 'a', 900, '{"a":300,"b":300,"c":300}'))::text, true);
select is(pg_temp.net(array[current_setting('test.e_self')::uuid], 'a'), 600::bigint,
  'payer in split: Asha is owed 600, not 900 (her own 300 is not owed to herself)');
select is(pg_temp.net(array[current_setting('test.e_self')::uuid], 'b'), -300::bigint,
  'payer in split: Bala owes his 300');

-- 5. Uneven amounts ------------------------------------------------------------
select throws_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('1 day', 'a', 1000, '{"a":333,"b":333,"c":333}'))$$, current_setting('test.trip')),
  'allocation_mismatch', 'rounding: shares that lose a paisa are refused');
select throws_ok(format($$select public.create_expense(%L, gen_random_uuid(),
  pg_temp.exp('1 day', 'a', 1000, '{"a":334,"b":334,"c":333}'))$$, current_setting('test.trip')),
  'allocation_mismatch', 'rounding: shares that add a paisa are refused');
select is((select count(*) from public.expenses e where e.trip_id = current_setting('test.trip')::uuid
  and e.base_amount <> (select sum(base_amount) from public.expense_allocations a where a.expense_id = e.id)),
  0::bigint, 'rounding: every stored expense reconciles exactly');

-- 6. Circular debts ----------------------------------------------------------------
select set_config('test.c1', public.create_expense(current_setting('test.trip')::uuid, gen_random_uuid(),
  pg_temp.exp('1 day', 'a', 500, '{"b":500}'))::text, true);
select set_config('test.c2', public.create_expense(current_setting('test.trip')::uuid, gen_random_uuid(),
  pg_temp.exp('1 day', 'b', 500, '{"c":500}'))::text, true);
select set_config('test.c3', public.create_expense(current_setting('test.trip')::uuid, gen_random_uuid(),
  pg_temp.exp('1 day', 'c', 500, '{"a":500}'))::text, true);
select is(
  (select array_agg(pg_temp.net(array[current_setting('test.c1'), current_setting('test.c2'), current_setting('test.c3')]::uuid[], p) order by p)
   from unnest(array['a', 'b', 'c']) p),
  array[0, 0, 0]::bigint[], 'circular: A->B->C->A nets to zero, so no transfers are suggested');
select is((select sum(pg_temp.net(array(select id from public.expenses where trip_id = current_setting('test.trip')::uuid), p))
  from unnest(array['a', 'b', 'c', 'd']) p), 0::numeric, 'all balances in the trip sum to zero');

-- 7. Two people editing at the same time --------------------------------------------
select set_config('test.e_conc', public.create_expense(current_setting('test.trip')::uuid, gen_random_uuid(),
  pg_temp.exp('1 day', 'b', 400, '{"a":200,"b":200}'))::text, true);
-- Both opened version 1. Bala (payer) saves first; Asha (Admin) saves second with the old version.
select pg_temp.as_user('b');
select is(public.update_expense(current_setting('test.e_conc')::uuid, 1,
  pg_temp.exp('1 day', 'b', 600, '{"a":300,"b":300}') || '{"title":"Bala edit"}'), 2, 'concurrent: first save wins');
select pg_temp.as_user('a');
select throws_ok(format($$select public.update_expense(%L, 1,
  pg_temp.exp('1 day', 'b', 999, '{"a":999}') || '{"title":"Asha edit"}')$$, current_setting('test.e_conc')),
  'version_conflict', 'concurrent: the stale save is refused, not merged');
select is((select title || ' ' || base_amount from public.expenses where id = current_setting('test.e_conc')::uuid),
  'Bala edit 600', 'concurrent: the first edit is intact');
select set_config('test.req', gen_random_uuid()::text, true);
select is(public.create_expense(current_setting('test.trip')::uuid, current_setting('test.req')::uuid, pg_temp.exp('1 day', 'a', 100, '{"a":100}')),
          public.create_expense(current_setting('test.trip')::uuid, current_setting('test.req')::uuid, pg_temp.exp('1 day', 'a', 100, '{"a":100}')),
  'double submit: the same request creates one expense');

-- 8. New stop between two stops -----------------------------------------------------
select public.add_stop(current_setting('test.trip')::uuid, 0, null, '{"name":"Delhi"}');
select public.add_stop(current_setting('test.trip')::uuid, 1, null, '{"name":"Jaipur"}');
select public.update_segment((select id from public.route_segments where trip_id = current_setting('test.trip')::uuid), 2, 'train', '');
select is(public.add_stop(current_setting('test.trip')::uuid, 3, 1, '{"name":"Agra"}'), 4, 'route: stop inserted between');
select pg_temp.as_user('b'); -- another member sees the same order
select is((select string_agg(name, ' > ' order by position) from public.route_stops where trip_id = current_setting('test.trip')::uuid),
  'Delhi > Agra > Jaipur', 'route: everyone sees the new order');
select is((select string_agg(a.name || '-' || b.name, ', ' order by a.position) from public.route_segments s
  join public.route_stops a on a.id = s.from_stop_id join public.route_stops b on b.id = s.to_stop_id
  where s.trip_id = current_setting('test.trip')::uuid),
  'Delhi-Agra, Agra-Jaipur', 'route: legs are rebuilt for the new order');
select throws_ok(format($$select public.add_stop(%L, 3, null, '{"name":"Stale"}')$$, current_setting('test.trip')),
  'version_conflict', 'route: an edit from a stale page is refused');

-- 9. Travel mode changed between two stops ------------------------------------------
select public.update_segment((select s.id from public.route_segments s join public.route_stops a on a.id = s.from_stop_id
  where a.name = 'Agra' and s.trip_id = current_setting('test.trip')::uuid), 4, 'bus', 'Volvo AC');
select pg_temp.as_user('c');
select is((select s.mode::text || ' ' || s.notes from public.route_segments s join public.route_stops a on a.id = s.from_stop_id
  where a.name = 'Agra' and s.trip_id = current_setting('test.trip')::uuid), 'bus Volvo AC',
  'mode: saved for that leg and visible to others');
select is((select count(*) from public.route_segments where trip_id = current_setting('test.trip')::uuid and mode is not null),
  1::bigint, 'mode: other legs are unchanged');

select * from finish();
rollback;
