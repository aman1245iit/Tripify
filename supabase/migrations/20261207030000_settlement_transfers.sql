-- Phase 6: recorded settlement payments (user-reported, not bank-verified).
-- Rules: docs/DECISIONS.md (Recorded payments, Who records, Undo payment, Settlement table, Duplicates/conflicts).
-- Suggested transfers are computed on the fly from expenses and these rows; they are not stored.
-- Rows are never edited or deleted: undo sets undone_at/undone_by, so the row is its own audit trail.

create table public.settlement_transfers (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id),
  client_request_id uuid not null,
  from_user uuid not null references public.users (id),
  to_user uuid not null references public.users (id),
  amount bigint not null check (amount > 0 and amount <= 900000000000000), -- trip base currency, minor units
  recorded_by uuid not null references public.users (id),
  recorded_at timestamptz not null default now(),
  undone_at timestamptz,
  undone_by uuid references public.users (id),
  constraint settlement_transfers_request_unique unique (trip_id, client_request_id),
  constraint settlement_transfers_distinct check (from_user <> to_user),
  constraint settlement_transfers_undo_consistent check ((undone_at is null) = (undone_by is null))
);

create index settlement_transfers_trip_idx on public.settlement_transfers (trip_id, recorded_at);

-- Record a payment. Caller: active member who is the payer or receiver, or an active Admin.
-- Both people must have been in the trip at some point. A repeated request ID returns the first row.
create function public.record_transfer(
  p_trip_id uuid, p_request_id uuid, p_from uuid, p_to uuid, p_amount bigint
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_admin boolean;
  v_id uuid;
begin
  select role = 'admin' into v_admin
  from public.trip_memberships where trip_id = p_trip_id and user_id = uid and left_at is null;
  if v_admin is null then raise exception 'not_member'; end if;
  if not v_admin and uid <> p_from and uid <> p_to then raise exception 'not_party_or_admin'; end if;
  if (select count(distinct user_id) from public.trip_memberships
      where trip_id = p_trip_id and user_id in (p_from, p_to)) < 2 then
    raise exception 'unknown_participant';
  end if;

  insert into public.settlement_transfers (trip_id, client_request_id, from_user, to_user, amount, recorded_by)
  values (p_trip_id, p_request_id, p_from, p_to, p_amount, uid)
  on conflict (trip_id, client_request_id) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.settlement_transfers
    where trip_id = p_trip_id and client_request_id = p_request_id and recorded_by = uid;
    if v_id is null then raise exception 'version_conflict'; end if;
  end if;
  return v_id;
end;
$$;

-- Undo a recorded payment. Caller: the person who recorded it (still an active member) or an active Admin.
create function public.undo_transfer(p_transfer_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  t public.settlement_transfers;
  v_admin boolean;
begin
  select * into t from public.settlement_transfers where id = p_transfer_id for update;
  if t.id is null then raise exception 'not_found'; end if;
  select role = 'admin' into v_admin
  from public.trip_memberships where trip_id = t.trip_id and user_id = uid and left_at is null;
  if v_admin is null then
    if exists (select 1 from public.trip_memberships where trip_id = t.trip_id and user_id = uid) then
      raise exception 'not_member';
    end if;
    raise exception 'not_found';
  end if;
  if not v_admin and t.recorded_by <> uid then raise exception 'not_recorder_or_admin'; end if;
  if t.undone_at is not null then raise exception 'invalid_status'; end if;
  update public.settlement_transfers set undone_at = now(), undone_by = uid where id = p_transfer_id;
end;
$$;

-- Privileges and RLS: members (current and former) read; writes only through the functions.

revoke all on table public.settlement_transfers from anon, authenticated;
grant select on table public.settlement_transfers to authenticated;

revoke execute on function
  public.record_transfer(uuid, uuid, uuid, uuid, bigint),
  public.undo_transfer(uuid)
from public, anon;
grant execute on function
  public.record_transfer(uuid, uuid, uuid, uuid, bigint),
  public.undo_transfer(uuid)
to authenticated;

alter table public.settlement_transfers enable row level security;

create policy "settlement_transfers: members read" on public.settlement_transfers
  for select to authenticated
  using (private.is_trip_member(trip_id));
