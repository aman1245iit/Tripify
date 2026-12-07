-- Phase 9: live-update signals and in-app notifications.
-- Rules: docs/DECISIONS.md (Notification channels, Notification events, Notification preferences, Live updates).
-- Both are filled by triggers, so every existing function is covered without being rewritten.
-- The actor is auth.uid(); they are never notified about their own action.

-- Live-update signal: one row per trip, touched by every change. Carries no trip data, so a
-- Realtime subscriber learns only "trip X changed at T" and re-fetches through RLS.
create table public.trip_signals (
  trip_id uuid primary key references public.trips (id),
  changed_at timestamptz not null default now()
);

create type public.notification_kind as enum (
  'expense_added', 'expense_updated', 'expense_cancelled', 'expense_restored',
  'payment_recorded', 'payment_undone',
  'member_joined', 'member_left',
  'trip_closed', 'trip_reopened'
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id),
  trip_id uuid not null references public.trips (id),
  kind public.notification_kind not null,
  actor_id uuid references public.users (id),
  expense_id uuid references public.expenses (id),
  transfer_id uuid references public.settlement_transfers (id),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- Helpers ------------------------------------------------------------------------------

create function private.signal_trip() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_trip uuid;
begin
  if tg_table_name = 'trips' then v_trip := new.id;
  elsif tg_op = 'DELETE' then v_trip := old.trip_id;
  else v_trip := new.trip_id;
  end if;
  insert into public.trip_signals (trip_id, changed_at) values (v_trip, now())
  on conflict (trip_id) do update set changed_at = excluded.changed_at;
  return null;
end;
$$;

-- One notification per recipient, skipping the actor and nulls.
create function private.notify(
  p_users uuid[], p_trip uuid, p_kind public.notification_kind,
  p_expense uuid default null, p_transfer uuid default null
) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, trip_id, kind, actor_id, expense_id, transfer_id)
  select distinct u, p_trip, p_kind, auth.uid(), p_expense, p_transfer
  from unnest(p_users) as u
  where u is not null and u is distinct from auth.uid();
$$;

create function private.active_members(p_trip uuid) returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(user_id), '{}') from public.trip_memberships
  where trip_id = p_trip and left_at is null;
$$;

-- Events ---------------------------------------------------------------------------------

-- Deferred to commit, so the expense's shares (written after the expense row) are visible.
create function private.notify_expense() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_kind public.notification_kind;
  v_users uuid[];
begin
  if tg_op = 'INSERT' then v_kind := 'expense_added';
  elsif old.cancelled_at is null and new.cancelled_at is not null then v_kind := 'expense_cancelled';
  elsif old.cancelled_at is not null and new.cancelled_at is null then v_kind := 'expense_restored';
  elsif new.version <> old.version then v_kind := 'expense_updated';
  else return null;
  end if;
  select array_agg(user_id) || new.payer_id into v_users
  from public.expense_allocations where expense_id = new.id;
  perform private.notify(coalesce(v_users, array[new.payer_id]), new.trip_id, v_kind, new.id);
  return null;
end;
$$;

create function private.notify_transfer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.notify(array[new.from_user, new.to_user], new.trip_id, 'payment_recorded', null, new.id);
  elsif old.undone_at is null and new.undone_at is not null then
    perform private.notify(array[new.from_user, new.to_user], new.trip_id, 'payment_undone', null, new.id);
  end if;
  return null;
end;
$$;

create function private.notify_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- The trip creator's own first membership has no one else to tell.
    perform private.notify(private.active_members(new.trip_id), new.trip_id, 'member_joined');
  elsif old.left_at is null and new.left_at is not null then
    perform private.notify(private.active_members(new.trip_id), new.trip_id, 'member_left');
  end if;
  return null;
end;
$$;

create function private.notify_trip_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status <> new.status then
    perform private.notify(
      private.active_members(new.id), new.id,
      case new.status when 'closed' then 'trip_closed' else 'trip_reopened' end::public.notification_kind
    );
  end if;
  return null;
end;
$$;

create trigger expenses_signal after insert or update or delete on public.expenses
  for each row execute function private.signal_trip();
create trigger settlement_transfers_signal after insert or update or delete on public.settlement_transfers
  for each row execute function private.signal_trip();
create trigger trip_memberships_signal after insert or update or delete on public.trip_memberships
  for each row execute function private.signal_trip();
create trigger route_stops_signal after insert or update or delete on public.route_stops
  for each row execute function private.signal_trip();
create trigger route_segments_signal after insert or update or delete on public.route_segments
  for each row execute function private.signal_trip();
create trigger trips_signal after update on public.trips
  for each row execute function private.signal_trip();

create constraint trigger expenses_notify after insert or update on public.expenses
  deferrable initially deferred
  for each row execute function private.notify_expense();
create trigger settlement_transfers_notify after insert or update on public.settlement_transfers
  for each row execute function private.notify_transfer();
create trigger trip_memberships_notify after insert or update on public.trip_memberships
  for each row execute function private.notify_membership();
create trigger trips_notify after update on public.trips
  for each row execute function private.notify_trip_status();

-- Reading state -----------------------------------------------------------------------------

-- Mark the caller's notifications read: the given ids, or all of them when p_ids is null.
create function public.mark_notifications_read(p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := private.require_user();
begin
  update public.notifications set read_at = now()
  where user_id = uid and read_at is null and (p_ids is null or id = any (p_ids));
end;
$$;

-- Privileges and RLS -------------------------------------------------------------------------

revoke all on table public.trip_signals, public.notifications from anon, authenticated;
grant select on table public.trip_signals, public.notifications to authenticated;

revoke execute on function
  private.signal_trip(), private.notify_expense(), private.notify_transfer(),
  private.notify_membership(), private.notify_trip_status(), private.active_members(uuid),
  private.notify(uuid[], uuid, public.notification_kind, uuid, uuid)
from public, anon, authenticated;

revoke execute on function public.mark_notifications_read(uuid[]) from public, anon;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

alter table public.trip_signals enable row level security;
alter table public.notifications enable row level security;

create policy "trip_signals: members read" on public.trip_signals
  for select to authenticated
  using (private.is_trip_member(trip_id));

create policy "notifications: own read" on public.notifications
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Supabase Realtime delivers changes of these two tables (RLS still decides who receives what).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.trip_signals, public.notifications;
  end if;
end;
$$;
