-- Daily AI limits (DECISIONS "AI and OCR provider"): consume_ai_quota. Run: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-a000-0000000000c1', 'carol@test.local', '{}'),
  ('00000000-0000-4000-a000-0000000000c2', 'dan@test.local', '{}');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000c1","role":"authenticated"}', true);

select is((select bool_and(public.consume_ai_quota('trip_suggestions')) from generate_series(1, 10)), true,
  'first 10 suggestion requests of the day are allowed');
select is(public.consume_ai_quota('trip_suggestions'), false, 'the 11th is refused');
select is(public.consume_ai_quota('receipt_scan'), true, 'receipt scans have their own count');
select throws_ok($$select public.consume_ai_quota('anything')$$, 'invalid_status', 'unknown kinds are refused');

-- Another user's count is separate.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-a000-0000000000c2","role":"authenticated"}', true);
select is(public.consume_ai_quota('trip_suggestions'), true, 'limits are per user');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok($$select public.consume_ai_quota('trip_suggestions')$$, '42501', null,
  'signed-out visitors cannot use AI');

select * from finish();
rollback;
