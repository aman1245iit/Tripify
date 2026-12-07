-- Phase 2a: users, trips, membership periods, invitations, membership audit.
-- Design: docs/DATABASE.md §3–5, §11; decisions in docs/DECISIONS.md.
-- Access model: the client may only SELECT what RLS allows (and update its own profile).
-- All other writes go through server-side functions added in later migrations.

create schema if not exists private;

-- Enums ---------------------------------------------------------------------

create type public.trip_status as enum ('active', 'closed');
create type public.member_role as enum ('admin', 'member');
create type public.theme_preference as enum ('light', 'dark');

-- Shared trigger: keep updated_at current -------------------------------------

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- users: profile for each Supabase Auth user (no email or password copied here) --

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text check (avatar_url is null or avatar_url like 'https://%'),
  theme public.theme_preference not null default 'light',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger users_updated_at before update on public.users
  for each row execute function private.set_updated_at();

create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(new.email, '@', 1), ''),
      'Traveller'
    ), 80),
    case when new.raw_user_meta_data ->> 'avatar_url' like 'https://%'
      then new.raw_user_meta_data ->> 'avatar_url' end
  );
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- trips -----------------------------------------------------------------------

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  origin text not null check (char_length(trim(origin)) between 1 and 120),
  destination text not null check (char_length(trim(destination)) between 1 and 120),
  start_date date not null,
  end_date date not null,
  base_currency char(3) not null check (base_currency ~ '^[A-Z]{3}$'),
  status public.trip_status not null default 'active',
  created_by uuid not null references public.users (id),
  closed_at timestamptz,
  closed_by uuid references public.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_dates_valid check (end_date >= start_date),
  constraint trips_closed_consistent check (
    (status = 'closed') = (closed_at is not null and closed_by is not null)
  )
);

create index trips_created_by_idx on public.trips (created_by);
create trigger trips_updated_at before update on public.trips
  for each row execute function private.set_updated_at();

-- trip_memberships: one row per membership period; rejoining adds a new row ----
-- Status is derived: left_at is null = active. Eligibility: joined_at <= t < left_at (UTC).

create table public.trip_memberships (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  user_id uuid not null references public.users (id),
  role public.member_role not null default 'member',
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  created_at timestamptz not null default now(),
  constraint trip_memberships_period_valid check (left_at is null or left_at > joined_at)
);

-- At most one open period per user per trip. Overlap of closed periods is an OPEN QUESTION (DATABASE §4).
create unique index trip_memberships_one_open_idx
  on public.trip_memberships (trip_id, user_id) where left_at is null;
create index trip_memberships_trip_user_idx on public.trip_memberships (trip_id, user_id);
create index trip_memberships_user_idx on public.trip_memberships (user_id);

-- invitations: shareable link/join code. Expiry/approval are OPEN QUESTIONS, so no columns yet.

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  code text not null unique check (code ~ '^[A-Za-z0-9_-]{16,64}$'),
  created_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create index invitations_trip_idx on public.invitations (trip_id);

-- membership_audit_logs: append-only history of membership changes -------------

create table public.membership_audit_logs (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips (id),
  membership_id uuid not null references public.trip_memberships (id),
  actor_id uuid not null references public.users (id),
  action text not null check (action in ('join', 'leave', 'edit_times', 'change_role')),
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);

create index membership_audit_logs_trip_idx on public.membership_audit_logs (trip_id, created_at);

-- RLS helpers (private schema: not exposed through the Data API) ---------------

-- Any membership period, current or past: former members still need to see balances they owe.
create function private.is_trip_member(p_trip_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_memberships m
    where m.trip_id = p_trip_id and m.user_id = (select auth.uid())
  );
$$;

create function private.is_trip_admin(p_trip_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.trip_memberships m
    where m.trip_id = p_trip_id and m.user_id = (select auth.uid())
      and m.role = 'admin' and m.left_at is null
  );
$$;

create function private.shares_trip_with(p_user_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.trip_memberships theirs
    join public.trip_memberships mine on mine.trip_id = theirs.trip_id
    where theirs.user_id = p_user_id and mine.user_id = (select auth.uid())
  );
$$;

-- Privileges: start from nothing, then grant only what the client needs ----------

revoke all on table public.users, public.trips, public.trip_memberships,
  public.invitations, public.membership_audit_logs from anon, authenticated;

grant select on table public.users, public.trips, public.trip_memberships,
  public.invitations, public.membership_audit_logs to authenticated;
grant update (display_name, avatar_url, theme) on table public.users to authenticated;

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_trip_member(uuid), private.is_trip_admin(uuid),
  private.shares_trip_with(uuid) to authenticated;

-- Row-level security ----------------------------------------------------------

alter table public.users enable row level security;
alter table public.trips enable row level security;
alter table public.trip_memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.membership_audit_logs enable row level security;

create policy "users: read self and trip-mates" on public.users
  for select to authenticated
  using (id = (select auth.uid()) or private.shares_trip_with(id));

create policy "users: update self" on public.users
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "trips: members read" on public.trips
  for select to authenticated
  using (private.is_trip_member(id));

create policy "trip_memberships: members read" on public.trip_memberships
  for select to authenticated
  using (private.is_trip_member(trip_id));

create policy "invitations: admins read" on public.invitations
  for select to authenticated
  using (private.is_trip_admin(trip_id));

create policy "membership_audit_logs: members read" on public.membership_audit_logs
  for select to authenticated
  using (private.is_trip_member(trip_id));
