-- Phase 5a: expenses, allocations and their audit history.
-- Rules: docs/DECISIONS.md (FX rounding, FX rate (interim), Planned expenses, Cancel/restore,
-- Duplicates/conflicts, Exact split + FX, Payer eligibility, Allocation table, Base currency).
-- The API computes splits with lib/finance; these functions re-check every invariant, so a caller
-- going straight to the database can only produce what an honest exact split could.
-- Errors are raised with a short code as the message, like the Phase 4 functions.

create type public.expense_category as enum ('stay', 'food', 'transport', 'activities', 'shopping', 'other');
create type public.expense_status as enum ('planned', 'actual'); -- cancelled = cancelled_at is set
create type public.split_method as enum ('equal', 'exact');

-- Money is integer minor units. Cap keeps every value a safe JavaScript integer.
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  client_request_id uuid not null,
  title text not null check (char_length(trim(title)) between 1 and 120),
  notes text check (notes is null or char_length(notes) <= 1000),
  category public.expense_category not null,
  occurred_at timestamptz not null,
  payer_id uuid not null references public.users (id),
  payer_override boolean not null default false,
  amount bigint not null check (amount > 0 and amount <= 900000000000000),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  fx_rate numeric(24, 12) check (fx_rate is null or fx_rate > 0), -- 1 unit of currency = fx_rate base units
  base_amount bigint not null check (base_amount > 0 and base_amount <= 900000000000000),
  split_method public.split_method not null,
  status public.expense_status not null,
  cancelled_at timestamptz,
  cancelled_by uuid references public.users (id),
  version integer not null default 1,
  created_by uuid not null references public.users (id),
  updated_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expenses_request_unique unique (trip_id, client_request_id),
  constraint expenses_cancel_consistent check ((cancelled_at is null) = (cancelled_by is null))
);

create index expenses_trip_idx on public.expenses (trip_id, occurred_at);
create index expenses_payer_idx on public.expenses (payer_id);
create trigger expenses_updated_at before update on public.expenses
  for each row execute function private.set_updated_at();

-- One row per participant: their share in the expense currency and in the trip base currency.
create table public.expense_allocations (
  expense_id uuid not null references public.expenses (id),
  user_id uuid not null references public.users (id),
  amount bigint not null check (amount >= 0),
  base_amount bigint not null check (base_amount >= 0),
  eligibility_override boolean not null default false, -- included by an Admin outside their membership time
  primary key (expense_id, user_id)
);

create index expense_allocations_user_idx on public.expense_allocations (user_id);

create table public.expense_audit_logs (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips (id),
  expense_id uuid not null references public.expenses (id),
  actor_id uuid not null references public.users (id),
  action text not null check (action in ('create', 'update', 'mark_actual', 'cancel', 'restore')),
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index expense_audit_logs_expense_idx on public.expense_audit_logs (expense_id, id);

-- Helpers --------------------------------------------------------------------

-- Returns the override flag to store. Eligible: some period with joined_at <= t < left_at.
-- Otherwise the person must have been in the trip at some point and the caller may override.
create function private.check_participant(
  p_trip_id uuid, p_user_id uuid, p_at timestamptz, p_override boolean, p_can_override boolean
) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.trip_memberships
    where trip_id = p_trip_id and user_id = p_user_id
      and joined_at <= p_at and (left_at is null or p_at < left_at)
  ) then
    return false;
  end if;
  if not exists (select 1 from public.trip_memberships where trip_id = p_trip_id and user_id = p_user_id) then
    raise exception 'unknown_participant';
  end if;
  if not (p_override and p_can_override) then raise exception 'ineligible_participant'; end if;
  return true;
end;
$$;

-- Same currency as the trip: no rate and identical amounts. Other currency: a rate is required.
create function private.check_amounts(
  p_trip_id uuid, p_currency text, p_fx_rate numeric, p_amount bigint, p_base_amount bigint
) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_currency = (select base_currency from public.trips where id = p_trip_id) then
    if p_fx_rate is not null or p_base_amount is distinct from p_amount then raise exception 'invalid_amount'; end if;
  elsif p_fx_rate is null then
    raise exception 'fx_rate_required';
  end if;
end;
$$;

create function private.expense_snapshot(p_expense_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select (to_jsonb(e) - 'client_request_id' - 'created_at' - 'updated_at')
    || jsonb_build_object('allocations', coalesce((
      select jsonb_agg(to_jsonb(a) - 'expense_id' order by a.user_id)
      from public.expense_allocations a where a.expense_id = e.id
    ), '[]'::jsonb))
  from public.expenses e where e.id = p_expense_id;
$$;

-- Replaces an expense's allocations and checks they reconcile exactly in both currencies.
-- Overrides already set by an Admin may be kept by a non-Admin editor (e.g. the payer).
create function private.set_allocations(p_expense_id uuid, p_allocations jsonb, p_is_admin boolean)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  e public.expenses;
  v_prev uuid[];
  r record;
begin
  select * into e from public.expenses where id = p_expense_id;
  if jsonb_typeof(p_allocations) is distinct from 'array' or jsonb_array_length(p_allocations) = 0
     or (select count(distinct x ->> 'user_id') from jsonb_array_elements(p_allocations) x)
        <> jsonb_array_length(p_allocations) then
    raise exception 'allocation_mismatch';
  end if;

  select coalesce(array_agg(user_id), '{}') into v_prev
  from public.expense_allocations where expense_id = p_expense_id and eligibility_override;
  delete from public.expense_allocations where expense_id = p_expense_id;

  for r in
    select * from jsonb_to_recordset(p_allocations)
      as x(user_id uuid, amount bigint, base_amount bigint, override boolean)
  loop
    if r.user_id is null or r.amount is null or r.base_amount is null then raise exception 'invalid_amount'; end if;
    insert into public.expense_allocations (expense_id, user_id, amount, base_amount, eligibility_override)
    values (p_expense_id, r.user_id, r.amount, r.base_amount,
      private.check_participant(e.trip_id, r.user_id, e.occurred_at, coalesce(r.override, false),
                                p_is_admin or r.user_id = any (v_prev)));
  end loop;

  if (select sum(amount) from public.expense_allocations where expense_id = p_expense_id) <> e.amount
     or (select sum(base_amount) from public.expense_allocations where expense_id = p_expense_id) <> e.base_amount then
    raise exception 'allocation_mismatch';
  end if;
end;
$$;

-- Locks an expense for a change by its payer or an active Admin; checks the expected version.
create function private.lock_expense(p_expense_id uuid, p_version integer, out e public.expenses, out is_admin boolean)
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user();
begin
  select * into e from public.expenses where id = p_expense_id for update;
  if e.id is null then raise exception 'not_found'; end if;
  select role = 'admin' into is_admin
  from public.trip_memberships where trip_id = e.trip_id and user_id = uid and left_at is null;
  if is_admin is null then
    -- Never confirm that an expense exists to someone outside the trip.
    if exists (select 1 from public.trip_memberships where trip_id = e.trip_id and user_id = uid) then
      raise exception 'not_member';
    end if;
    raise exception 'not_found';
  end if;
  if not is_admin and e.payer_id <> uid then raise exception 'not_payer_or_admin'; end if;
  if e.version <> p_version then raise exception 'version_conflict'; end if;
end;
$$;

-- Expenses -------------------------------------------------------------------

-- p_expense: {title, notes, category, occurred_at, payer_id, payer_override, amount, currency,
--             fx_rate, base_amount, split_method, status, allocations: [{user_id, amount, base_amount, override}]}
-- A repeat with the same request ID returns the first expense instead of creating another.
create function public.create_expense(p_trip_id uuid, p_request_id uuid, p_expense jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  d jsonb := p_expense;
  v_admin boolean;
  v_id uuid;
begin
  select role = 'admin' into v_admin
  from public.trip_memberships where trip_id = p_trip_id and user_id = uid and left_at is null;
  if v_admin is null then raise exception 'not_member'; end if;

  select id into v_id from public.expenses
  where trip_id = p_trip_id and client_request_id = p_request_id and created_by = uid;
  if v_id is not null then return v_id; end if;

  perform private.check_amounts(p_trip_id, d ->> 'currency', (d ->> 'fx_rate')::numeric,
                                (d ->> 'amount')::bigint, (d ->> 'base_amount')::bigint);

  insert into public.expenses (
    trip_id, client_request_id, title, notes, category, occurred_at, payer_id, payer_override,
    amount, currency, fx_rate, base_amount, split_method, status, created_by, updated_by
  ) values (
    p_trip_id, p_request_id, trim(d ->> 'title'), nullif(trim(d ->> 'notes'), ''),
    (d ->> 'category')::public.expense_category, (d ->> 'occurred_at')::timestamptz,
    (d ->> 'payer_id')::uuid,
    private.check_participant(p_trip_id, (d ->> 'payer_id')::uuid, (d ->> 'occurred_at')::timestamptz,
                              coalesce((d ->> 'payer_override')::boolean, false), v_admin),
    (d ->> 'amount')::bigint, d ->> 'currency', (d ->> 'fx_rate')::numeric, (d ->> 'base_amount')::bigint,
    (d ->> 'split_method')::public.split_method, (d ->> 'status')::public.expense_status, uid, uid
  )
  on conflict (trip_id, client_request_id) do nothing
  returning id into v_id;

  if v_id is null then -- a concurrent identical request won the race
    select id into v_id from public.expenses
    where trip_id = p_trip_id and client_request_id = p_request_id and created_by = uid;
    if v_id is null then raise exception 'version_conflict'; end if;
    return v_id;
  end if;

  perform private.set_allocations(v_id, d -> 'allocations', v_admin);

  insert into public.expense_audit_logs (trip_id, expense_id, actor_id, action, after)
  values (p_trip_id, v_id, uid, 'create', private.expense_snapshot(v_id));
  return v_id;
end;
$$;

-- Full replacement of an expense's details and split (payer or Admin). Planned -> actual is
-- "mark as actual"; actual -> planned is not allowed. Returns the new version.
create function public.update_expense(p_expense_id uuid, p_version integer, p_expense jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  d jsonb := p_expense;
  l record;
  v_before jsonb;
  v_status public.expense_status := (d ->> 'status')::public.expense_status;
begin
  select * into l from private.lock_expense(p_expense_id, p_version);
  if (l.e).cancelled_at is not null then raise exception 'expense_cancelled'; end if;
  if (l.e).status = 'actual' and v_status = 'planned' then raise exception 'invalid_status'; end if;

  v_before := private.expense_snapshot(p_expense_id);
  perform private.check_amounts((l.e).trip_id, d ->> 'currency', (d ->> 'fx_rate')::numeric,
                                (d ->> 'amount')::bigint, (d ->> 'base_amount')::bigint);

  update public.expenses set
    title = trim(d ->> 'title'),
    notes = nullif(trim(d ->> 'notes'), ''),
    category = (d ->> 'category')::public.expense_category,
    occurred_at = (d ->> 'occurred_at')::timestamptz,
    payer_id = (d ->> 'payer_id')::uuid,
    payer_override = private.check_participant(
      (l.e).trip_id, (d ->> 'payer_id')::uuid, (d ->> 'occurred_at')::timestamptz,
      coalesce((d ->> 'payer_override')::boolean, false),
      l.is_admin or ((l.e).payer_override and (l.e).payer_id = (d ->> 'payer_id')::uuid)),
    amount = (d ->> 'amount')::bigint,
    currency = d ->> 'currency',
    fx_rate = (d ->> 'fx_rate')::numeric,
    base_amount = (d ->> 'base_amount')::bigint,
    split_method = (d ->> 'split_method')::public.split_method,
    status = v_status,
    version = version + 1,
    updated_by = uid
  where id = p_expense_id;

  perform private.set_allocations(p_expense_id, d -> 'allocations', l.is_admin);

  insert into public.expense_audit_logs (trip_id, expense_id, actor_id, action, before, after)
  values ((l.e).trip_id, p_expense_id, uid,
          case when (l.e).status = 'planned' and v_status = 'actual' then 'mark_actual' else 'update' end,
          v_before, private.expense_snapshot(p_expense_id));
  return p_version + 1;
end;
$$;

create function public.cancel_expense(p_expense_id uuid, p_version integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  l record;
begin
  select * into l from private.lock_expense(p_expense_id, p_version);
  if (l.e).cancelled_at is not null then raise exception 'expense_cancelled'; end if;
  update public.expenses set cancelled_at = now(), cancelled_by = uid, version = version + 1, updated_by = uid
  where id = p_expense_id;
  insert into public.expense_audit_logs (trip_id, expense_id, actor_id, action)
  values ((l.e).trip_id, p_expense_id, uid, 'cancel');
  return p_version + 1;
end;
$$;

create function public.restore_expense(p_expense_id uuid, p_version integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  l record;
begin
  select * into l from private.lock_expense(p_expense_id, p_version);
  if (l.e).cancelled_at is null then raise exception 'invalid_status'; end if;
  update public.expenses set cancelled_at = null, cancelled_by = null, version = version + 1, updated_by = uid
  where id = p_expense_id;
  insert into public.expense_audit_logs (trip_id, expense_id, actor_id, action)
  values ((l.e).trip_id, p_expense_id, uid, 'restore');
  return p_version + 1;
end;
$$;

-- Base currency is locked once the trip has any expense (docs/DECISIONS.md "Base currency").
create or replace function public.update_trip(
  p_trip_id uuid, p_name text, p_origin text, p_destination text,
  p_start_date date, p_end_date date, p_base_currency text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin(p_trip_id);
  if upper(p_base_currency) <> (select base_currency from public.trips where id = p_trip_id)
     and exists (select 1 from public.expenses where trip_id = p_trip_id) then
    raise exception 'base_currency_locked';
  end if;
  update public.trips set
    name = trim(p_name), origin = trim(p_origin), destination = trim(p_destination),
    start_date = p_start_date, end_date = p_end_date, base_currency = upper(p_base_currency)
  where id = p_trip_id;
end;
$$;

-- Privileges -------------------------------------------------------------------

revoke all on table public.expenses, public.expense_allocations, public.expense_audit_logs
  from anon, authenticated;
grant select on table public.expenses, public.expense_allocations, public.expense_audit_logs
  to authenticated;

revoke execute on function
  private.check_participant(uuid, uuid, timestamptz, boolean, boolean),
  private.check_amounts(uuid, text, numeric, bigint, bigint),
  private.expense_snapshot(uuid),
  private.set_allocations(uuid, jsonb, boolean),
  private.lock_expense(uuid, integer)
from public, anon, authenticated;

revoke execute on function
  public.create_expense(uuid, uuid, jsonb),
  public.update_expense(uuid, integer, jsonb),
  public.cancel_expense(uuid, integer),
  public.restore_expense(uuid, integer)
from public, anon;
grant execute on function
  public.create_expense(uuid, uuid, jsonb),
  public.update_expense(uuid, integer, jsonb),
  public.cancel_expense(uuid, integer),
  public.restore_expense(uuid, integer)
to authenticated;

-- Row-level security: current and former members read; all writes go through the functions.

alter table public.expenses enable row level security;
alter table public.expense_allocations enable row level security;
alter table public.expense_audit_logs enable row level security;

create policy "expenses: members read" on public.expenses
  for select to authenticated
  using (private.is_trip_member(trip_id));

create policy "expense_allocations: members read" on public.expense_allocations
  for select to authenticated
  using (exists (select 1 from public.expenses e where e.id = expense_id and private.is_trip_member(e.trip_id)));

create policy "expense_audit_logs: members read" on public.expense_audit_logs
  for select to authenticated
  using (private.is_trip_member(trip_id));
