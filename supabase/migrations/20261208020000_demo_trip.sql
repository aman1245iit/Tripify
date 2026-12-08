-- "Try the demo" (docs/DECISIONS.md "Demo trip"): a guest (Supabase anonymous sign-in) gets one
-- ready-made trip of their own, shared with three fictional travellers who can never log in.
-- Times are relative to today, so the trip is always in progress (Day 5 of 6).

-- Fictional travellers: no password, a reserved .invalid email, banned for ever.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,
  banned_until, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select '00000000-0000-0000-0000-000000000000', p.id, 'authenticated', 'authenticated',
  p.email, '', '{"provider":"demo","providers":["demo"]}'::jsonb,
  jsonb_build_object('full_name', p.name),
  'infinity', now(), now(), '', '', '', ''
from (values
  ('00000000-0000-4000-8000-00000000de01'::uuid, 'riya@demo.tripify.invalid', 'Riya (demo)'),
  ('00000000-0000-4000-8000-00000000de02'::uuid, 'karan@demo.tripify.invalid', 'Karan (demo)'),
  ('00000000-0000-4000-8000-00000000de03'::uuid, 'neha@demo.tripify.invalid', 'Neha (demo)')
) as p (id, email, name)
on conflict (id) do nothing;

create function public.create_demo_trip() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  riya constant uuid := '00000000-0000-4000-8000-00000000de01';
  karan constant uuid := '00000000-0000-4000-8000-00000000de02';
  neha constant uuid := '00000000-0000-4000-8000-00000000de03';
  d1 timestamptz := ((current_date - 4)::timestamp at time zone 'UTC'); -- Day 1, 00:00 UTC
  v_trip uuid;
  v_id uuid;
  v_stops uuid[] := '{}';
  v_karan uuid;
  e record;
begin
  if not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'demo_only' using errcode = '42501';
  end if;

  -- One demo per guest; the lock stops a double click from making two.
  perform pg_advisory_xact_lock(hashtext('demo:' || uid::text));
  select id into v_trip from public.trips where created_by = uid order by created_at limit 1;
  if v_trip is not null then return v_trip; end if;

  update public.users set display_name = 'You (demo guest)' where id = uid;

  insert into public.trips (name, origin, destination, start_date, end_date, base_currency, created_by)
  values ('Rajasthan road trip (demo)', 'Delhi', 'Udaipur', current_date - 4, current_date + 1, 'INR', uid)
  returning id into v_trip;

  -- People: Neha joins late (Day 3, 09:00); Karan leaves early (Day 4, 08:00).
  insert into public.trip_memberships (trip_id, user_id, role, joined_at, left_at) values
    (v_trip, uid, 'admin', d1, null),
    (v_trip, riya, 'member', d1, null),
    (v_trip, karan, 'member', d1, d1 + interval '3 days 8 hours'),
    (v_trip, neha, 'member', d1 + interval '2 days 9 hours', null);
  select id into v_karan from public.trip_memberships where trip_id = v_trip and user_id = karan;

  insert into public.membership_audit_logs (trip_id, membership_id, actor_id, action, after, created_at)
  select v_trip, m.id, m.user_id, 'join',
    jsonb_build_object('role', m.role, 'created_trip', m.user_id = uid), m.joined_at
  from public.trip_memberships m where m.trip_id = v_trip;
  insert into public.membership_audit_logs (trip_id, membership_id, actor_id, action, after, created_at)
  values (v_trip, v_karan, karan, 'leave', jsonb_build_object('left_at', d1 + interval '3 days 8 hours'),
    d1 + interval '3 days 8 hours');

  -- Route: Delhi -> Jaipur -> Ajmer -> Pushkar -> Udaipur, a travel mode on every leg.
  for e in select * from (values
    (0, 'Delhi', null::interval, interval '6 hours'),
    (1, 'Jaipur', interval '11 hours', interval '2 days 9 hours'),
    (2, 'Ajmer', interval '2 days 11 hours', interval '2 days 13 hours'),
    (3, 'Pushkar', interval '2 days 14 hours', interval '3 days 9 hours'),
    (4, 'Udaipur', interval '3 days 16 hours', null::interval)
  ) as s (pos, name, arrive, depart) order by pos loop
    insert into public.route_stops (trip_id, position, name, arrival_at, departure_at, created_by)
    values (v_trip, e.pos, e.name, d1 + e.arrive, d1 + e.depart, uid)
    returning id into v_id;
    v_stops := v_stops || v_id;
  end loop;
  insert into public.route_segments (trip_id, from_stop_id, to_stop_id, mode) values
    (v_trip, v_stops[1], v_stops[2], 'train'),
    (v_trip, v_stops[2], v_stops[3], 'car'),
    (v_trip, v_stops[3], v_stops[4], 'car'),
    (v_trip, v_stops[4], v_stops[5], 'bus');

  -- Expenses, split equally among whoever was on the trip at that moment (amounts divide exactly).
  -- One is in USD at a locked rate; the farewell dinner is still planned, so it is not in balances.
  for e in select * from (values
    ('Train Delhi to Jaipur', 'transport', interval '7 hours', uid, 480000::bigint, 'INR', null::numeric, 480000::bigint, 'actual', array[uid, riya, karan]),
    ('Jaipur haveli, 2 nights', 'stay', interval '14 hours', riya, 900000, 'INR', null, 900000, 'actual', array[uid, riya, karan]),
    ('Dinner at Chokhi Dhani', 'food', interval '1 day 20 hours', karan, 240000, 'INR', null, 240000, 'actual', array[uid, riya, karan]),
    ('Cab via Ajmer to Pushkar', 'transport', interval '2 days 10 hours', uid, 360000, 'INR', null, 360000, 'actual', array[uid, riya, karan, neha]),
    ('Pushkar camel safari', 'activities', interval '2 days 16 hours', neha, 400000, 'INR', null, 400000, 'actual', array[uid, riya, karan, neha]),
    ('Bus Pushkar to Udaipur', 'transport', interval '3 days 9 hours', riya, 210000, 'INR', null, 210000, 'actual', array[uid, riya, neha]),
    ('Lake Pichola sunset boat', 'activities', interval '3 days 18 hours', uid, 3600, 'USD', 85, 306000, 'actual', array[uid, riya, neha]),
    ('Farewell dinner in Udaipur', 'food', interval '5 days 20 hours', uid, 600000, 'INR', null, 600000, 'planned', array[uid, riya, neha])
  ) as x (title, category, offset_at, payer, amount, currency, fx_rate, base_amount, status, people) loop
    insert into public.expenses (trip_id, client_request_id, title, category, occurred_at, payer_id,
      amount, currency, fx_rate, base_amount, split_method, status, created_by, updated_by, created_at)
    values (v_trip, gen_random_uuid(), e.title, e.category::public.expense_category, d1 + e.offset_at,
      e.payer, e.amount, e.currency, e.fx_rate, e.base_amount, 'equal', e.status::public.expense_status,
      e.payer, e.payer, least(now(), d1 + e.offset_at))
    returning id into v_id;
    insert into public.expense_allocations (expense_id, user_id, amount, base_amount)
    select v_id, p, e.amount / cardinality(e.people), e.base_amount / cardinality(e.people)
    from unnest(e.people) as p;
    insert into public.expense_audit_logs (trip_id, expense_id, actor_id, action, after, created_at)
    values (v_trip, v_id, e.payer, 'create', private.expense_snapshot(v_id), least(now(), d1 + e.offset_at));
  end loop;

  -- Karan settled part of his share with Riya before leaving; the rest stays to settle.
  insert into public.settlement_transfers (trip_id, client_request_id, from_user, to_user, amount, recorded_by, recorded_at)
  values (v_trip, gen_random_uuid(), karan, riya, 208000, karan, d1 + interval '3 days 7 hours 30 minutes');

  return v_trip;
end;
$$;

revoke execute on function public.create_demo_trip() from public, anon;
grant execute on function public.create_demo_trip() to authenticated;
