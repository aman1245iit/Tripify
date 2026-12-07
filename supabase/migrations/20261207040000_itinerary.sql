-- Phase 7: itinerary (ordered stops and the legs between them).
-- Rules: docs/DECISIONS.md (Route edits, Map (interim), Itinerary conflicts, New legs).
-- The database owns the order: stops have contiguous positions 0..n-1 and legs are rebuilt
-- from adjacency after every change, so stops and legs can never disagree.
-- Every change takes the trip's route_version and bumps it; a stale version raises version_conflict.

create type public.travel_mode as enum ('car', 'bus', 'train', 'flight', 'bike', 'walk');

alter table public.trips add column route_version integer not null default 0;

create table public.route_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  position integer not null check (position >= 0),
  name text not null check (char_length(trim(name)) between 1 and 120),
  arrival_at timestamptz,
  departure_at timestamptz,
  notes text check (notes is null or char_length(notes) <= 1000),
  created_by uuid not null references public.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint route_stops_times_valid check (arrival_at is null or departure_at is null or departure_at >= arrival_at),
  -- Deferred so positions can be shifted inside one transaction.
  constraint route_stops_position_unique unique (trip_id, position) deferrable initially deferred
);

create trigger route_stops_updated_at before update on public.route_stops
  for each row execute function private.set_updated_at();

-- A leg from one stop to the next. mode is null until someone chooses it.
create table public.route_segments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  from_stop_id uuid not null unique references public.route_stops (id),
  to_stop_id uuid not null unique references public.route_stops (id),
  mode public.travel_mode,
  notes text check (notes is null or char_length(notes) <= 300),
  constraint route_segments_distinct check (from_stop_id <> to_stop_id)
);

create index route_segments_trip_idx on public.route_segments (trip_id);

-- Helpers --------------------------------------------------------------------

-- Checks the caller is an active member and the version is current; bumps and returns the new version.
-- Someone who was never in the trip gets not_found, so trip and stop IDs are not confirmed to outsiders.
create function private.lock_route(p_trip_id uuid, p_version integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_version integer;
begin
  if not exists (
    select 1 from public.trip_memberships where trip_id = p_trip_id and user_id = uid and left_at is null
  ) then
    if exists (select 1 from public.trip_memberships where trip_id = p_trip_id and user_id = uid) then
      raise exception 'not_member';
    end if;
    raise exception 'not_found';
  end if;
  select route_version into v_version from public.trips where id = p_trip_id for update;
  if v_version is distinct from p_version then raise exception 'version_conflict'; end if;
  update public.trips set route_version = route_version + 1 where id = p_trip_id;
  return v_version + 1;
end;
$$;

-- Rebuild legs from the current order: keep legs whose stops are still adjacent (same direction),
-- drop the rest, add new legs with no mode.
create function private.sync_segments(p_trip_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.route_segments s
  where s.trip_id = p_trip_id and not exists (
    select 1 from public.route_stops a
    join public.route_stops b on b.trip_id = a.trip_id and b.position = a.position + 1
    where a.id = s.from_stop_id and b.id = s.to_stop_id
  );
  insert into public.route_segments (trip_id, from_stop_id, to_stop_id)
  select a.trip_id, a.id, b.id
  from public.route_stops a
  join public.route_stops b on b.trip_id = a.trip_id and b.position = a.position + 1
  where a.trip_id = p_trip_id
  on conflict do nothing;
$$;

create function private.stop_trip(p_stop_id uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_trip uuid;
begin
  select trip_id into v_trip from public.route_stops where id = p_stop_id;
  if v_trip is null then raise exception 'not_found'; end if;
  return v_trip;
end;
$$;

-- Stops -----------------------------------------------------------------------
-- p_stop: {name, arrival_at, departure_at, notes}; empty strings mean "not set".

-- Insert before p_position (0 = first); null appends at the end. Returns the new route version.
create function public.add_stop(p_trip_id uuid, p_version integer, p_position integer, p_stop jsonb)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_new integer := private.lock_route(p_trip_id, p_version);
  v_count integer;
  v_pos integer;
begin
  select count(*) into v_count from public.route_stops where trip_id = p_trip_id;
  if v_count >= 100 then raise exception 'too_many_stops'; end if;
  v_pos := coalesce(p_position, v_count);
  if v_pos < 0 or v_pos > v_count then raise exception 'invalid_position'; end if;

  update public.route_stops set position = position + 1 where trip_id = p_trip_id and position >= v_pos;
  insert into public.route_stops (trip_id, position, name, arrival_at, departure_at, notes, created_by)
  values (p_trip_id, v_pos, trim(p_stop ->> 'name'),
          nullif(p_stop ->> 'arrival_at', '')::timestamptz, nullif(p_stop ->> 'departure_at', '')::timestamptz,
          nullif(trim(p_stop ->> 'notes'), ''), auth.uid());
  perform private.sync_segments(p_trip_id);
  return v_new;
end;
$$;

create function public.update_stop(p_stop_id uuid, p_version integer, p_stop jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_new integer := private.lock_route(private.stop_trip(p_stop_id), p_version);
begin
  update public.route_stops set
    name = trim(p_stop ->> 'name'),
    arrival_at = nullif(p_stop ->> 'arrival_at', '')::timestamptz,
    departure_at = nullif(p_stop ->> 'departure_at', '')::timestamptz,
    notes = nullif(trim(p_stop ->> 'notes'), '')
  where id = p_stop_id;
  return v_new;
end;
$$;

create function public.remove_stop(p_stop_id uuid, p_version integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_trip uuid := private.stop_trip(p_stop_id);
  v_new integer := private.lock_route(v_trip, p_version);
  v_pos integer;
begin
  select position into v_pos from public.route_stops where id = p_stop_id;
  delete from public.route_segments where from_stop_id = p_stop_id or to_stop_id = p_stop_id;
  delete from public.route_stops where id = p_stop_id;
  update public.route_stops set position = position - 1 where trip_id = v_trip and position > v_pos;
  perform private.sync_segments(v_trip);
  return v_new;
end;
$$;

-- Move a stop to p_position (0-based, in the order after the move).
create function public.move_stop(p_stop_id uuid, p_version integer, p_position integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_trip uuid := private.stop_trip(p_stop_id);
  v_new integer := private.lock_route(v_trip, p_version);
  v_count integer;
  v_old integer;
begin
  select count(*) into v_count from public.route_stops where trip_id = v_trip;
  if p_position is null or p_position < 0 or p_position >= v_count then raise exception 'invalid_position'; end if;
  select position into v_old from public.route_stops where id = p_stop_id;
  if p_position < v_old then
    update public.route_stops set position = position + 1
    where trip_id = v_trip and position >= p_position and position < v_old;
  elsif p_position > v_old then
    update public.route_stops set position = position - 1
    where trip_id = v_trip and position > v_old and position <= p_position;
  end if;
  update public.route_stops set position = p_position where id = p_stop_id;
  perform private.sync_segments(v_trip);
  return v_new;
end;
$$;

-- Legs -------------------------------------------------------------------------

create function public.update_segment(p_segment_id uuid, p_version integer, p_mode text, p_notes text)
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_trip uuid;
  v_new integer;
begin
  select trip_id into v_trip from public.route_segments where id = p_segment_id;
  if v_trip is null then raise exception 'not_found'; end if;
  v_new := private.lock_route(v_trip, p_version);
  update public.route_segments set
    mode = nullif(p_mode, '')::public.travel_mode,
    notes = nullif(trim(p_notes), '')
  where id = p_segment_id;
  return v_new;
end;
$$;

-- Privileges and RLS ----------------------------------------------------------------

revoke all on table public.route_stops, public.route_segments from anon, authenticated;
grant select on table public.route_stops, public.route_segments to authenticated;

revoke execute on function
  private.lock_route(uuid, integer),
  private.sync_segments(uuid),
  private.stop_trip(uuid)
from public, anon, authenticated;

revoke execute on function
  public.add_stop(uuid, integer, integer, jsonb),
  public.update_stop(uuid, integer, jsonb),
  public.remove_stop(uuid, integer),
  public.move_stop(uuid, integer, integer),
  public.update_segment(uuid, integer, text, text)
from public, anon;
grant execute on function
  public.add_stop(uuid, integer, integer, jsonb),
  public.update_stop(uuid, integer, jsonb),
  public.remove_stop(uuid, integer),
  public.move_stop(uuid, integer, integer),
  public.update_segment(uuid, integer, text, text)
to authenticated;

alter table public.route_stops enable row level security;
alter table public.route_segments enable row level security;

create policy "route_stops: members read" on public.route_stops
  for select to authenticated
  using (private.is_trip_member(trip_id));

create policy "route_segments: members read" on public.route_segments
  for select to authenticated
  using (private.is_trip_member(trip_id));
