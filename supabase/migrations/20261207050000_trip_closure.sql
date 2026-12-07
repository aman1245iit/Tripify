-- Phase 8: closing and reopening a trip.
-- Rules: docs/DECISIONS.md (Closure lock, Reopen).
-- The lock is enforced with triggers on the tables themselves, so every existing and future
-- function is covered: expenses, membership periods, the itinerary and trip details are frozen
-- while a trip is closed. settlement_transfers has no trigger: settling up stays possible.

create table public.trip_audit_logs (
  id bigint generated always as identity primary key,
  trip_id uuid not null references public.trips (id),
  actor_id uuid not null references public.users (id),
  action text not null check (action in ('close', 'reopen')),
  created_at timestamptz not null default now()
);

create index trip_audit_logs_trip_idx on public.trip_audit_logs (trip_id, id);

-- Rejects changes to rows that belong to a closed trip.
create function private.reject_if_trip_closed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_trip uuid;
begin
  if tg_op = 'DELETE' then v_trip := old.trip_id; else v_trip := new.trip_id; end if;
  if exists (select 1 from public.trips where id = v_trip and status = 'closed') then
    raise exception 'trip_closed';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

-- A closed trip row may only change by being reopened.
create function private.reject_closed_trip_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'closed' and new.status = 'closed' then raise exception 'trip_closed'; end if;
  return new;
end;
$$;

create trigger expenses_trip_open before insert or update or delete on public.expenses
  for each row execute function private.reject_if_trip_closed();
create trigger trip_memberships_trip_open before insert or update or delete on public.trip_memberships
  for each row execute function private.reject_if_trip_closed();
create trigger route_stops_trip_open before insert or update or delete on public.route_stops
  for each row execute function private.reject_if_trip_closed();
create trigger route_segments_trip_open before insert or update or delete on public.route_segments
  for each row execute function private.reject_if_trip_closed();
create trigger trips_closed_frozen before update on public.trips
  for each row execute function private.reject_closed_trip_update();

-- Close / reopen (active Admin only) ------------------------------------------------

create function public.close_trip(p_trip_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_admin(p_trip_id);
begin
  update public.trips set status = 'closed', closed_at = now(), closed_by = uid
  where id = p_trip_id and status = 'active';
  if not found then raise exception 'invalid_status'; end if;
  insert into public.trip_audit_logs (trip_id, actor_id, action) values (p_trip_id, uid, 'close');
end;
$$;

create function public.reopen_trip(p_trip_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_admin(p_trip_id);
begin
  update public.trips set status = 'active', closed_at = null, closed_by = null
  where id = p_trip_id and status = 'closed';
  if not found then raise exception 'invalid_status'; end if;
  insert into public.trip_audit_logs (trip_id, actor_id, action) values (p_trip_id, uid, 'reopen');
end;
$$;

-- Privileges and RLS ----------------------------------------------------------------

revoke all on table public.trip_audit_logs from anon, authenticated;
grant select on table public.trip_audit_logs to authenticated;

revoke execute on function private.reject_if_trip_closed(), private.reject_closed_trip_update()
  from public, anon, authenticated;

revoke execute on function public.close_trip(uuid), public.reopen_trip(uuid) from public, anon;
grant execute on function public.close_trip(uuid), public.reopen_trip(uuid) to authenticated;

alter table public.trip_audit_logs enable row level security;

create policy "trip_audit_logs: members read" on public.trip_audit_logs
  for select to authenticated
  using (private.is_trip_member(trip_id));
