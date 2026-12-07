-- Phase 4a: server-side functions for trips, invitations and membership changes.
-- Each runs as one transaction, checks the caller itself (auth.uid()), and writes the audit log.
-- Rules: docs/DECISIONS.md (Trip edits, Invitations, Invite preview, Last Admin, Leave time).
-- Errors are raised with a short code as the message; the API maps codes to user-facing text.

-- One active invitation per trip.
create unique index invitations_one_active_idx on public.invitations (trip_id) where revoked_at is null;

-- Helpers --------------------------------------------------------------------

create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return uid;
end;
$$;

create function private.require_admin(p_trip_id uuid) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_user();
begin
  if not exists (
    select 1 from public.trip_memberships
    where trip_id = p_trip_id and user_id = uid and role = 'admin' and left_at is null
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return uid;
end;
$$;

-- A trip must always keep at least one active Admin (ownership transfer is still OPEN).
create function private.assert_has_admin(p_trip_id uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.trip_memberships
    where trip_id = p_trip_id and role = 'admin' and left_at is null
  ) then
    raise exception 'last_admin';
  end if;
end;
$$;

-- Trips ----------------------------------------------------------------------

create function public.create_trip(
  p_name text, p_origin text, p_destination text,
  p_start_date date, p_end_date date, p_base_currency text
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_trip uuid;
  v_membership uuid;
begin
  insert into public.trips (name, origin, destination, start_date, end_date, base_currency, created_by)
  values (trim(p_name), trim(p_origin), trim(p_destination), p_start_date, p_end_date, upper(p_base_currency), uid)
  returning id into v_trip;

  insert into public.trip_memberships (trip_id, user_id, role)
  values (v_trip, uid, 'admin')
  returning id into v_membership;

  insert into public.membership_audit_logs (trip_id, membership_id, actor_id, action, after)
  values (v_trip, v_membership, uid, 'join', jsonb_build_object('role', 'admin', 'created_trip', true));

  return v_trip;
end;
$$;

-- Base-currency lock once expenses exist is added with the expenses table (Phase 5).
create function public.update_trip(
  p_trip_id uuid, p_name text, p_origin text, p_destination text,
  p_start_date date, p_end_date date, p_base_currency text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin(p_trip_id);
  update public.trips set
    name = trim(p_name), origin = trim(p_origin), destination = trim(p_destination),
    start_date = p_start_date, end_date = p_end_date, base_currency = upper(p_base_currency)
  where id = p_trip_id;
end;
$$;

-- Invitations ----------------------------------------------------------------

-- Returns the trip's active code, creating one if needed. Admin only.
create function public.get_or_create_invitation(p_trip_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_admin(p_trip_id);
  v_code text;
begin
  select code into v_code from public.invitations where trip_id = p_trip_id and revoked_at is null;
  if v_code is null then
    -- 122 random bits from a v4 UUID; unique index guards against the (negligible) collision.
    insert into public.invitations (trip_id, code, created_by)
    values (p_trip_id, replace(gen_random_uuid()::text, '-', ''), uid)
    on conflict (trip_id) where revoked_at is null do nothing;
    select code into v_code from public.invitations where trip_id = p_trip_id and revoked_at is null;
  end if;
  return v_code;
end;
$$;

-- Revokes the active code (old links stop working) and returns a fresh one. Admin only.
create function public.regenerate_invitation(p_trip_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin(p_trip_id);
  update public.invitations set revoked_at = now() where trip_id = p_trip_id and revoked_at is null;
  return public.get_or_create_invitation(p_trip_id);
end;
$$;

-- What a signed-in non-member may see before joining: name and dates only.
create function public.preview_invitation(p_code text)
returns table (trip_id uuid, name text, start_date date, end_date date, is_member boolean)
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := private.require_user();
begin
  return query
    select t.id, t.name, t.start_date, t.end_date,
      exists (select 1 from public.trip_memberships m
              where m.trip_id = t.id and m.user_id = uid and m.left_at is null)
    from public.invitations i join public.trips t on t.id = i.trip_id
    where i.code = p_code and i.revoked_at is null;
end;
$$;

-- Membership -----------------------------------------------------------------

-- Join (or rejoin, as a new period) with an active code. Idempotent for current members.
create function public.join_trip(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_trip uuid;
  v_membership uuid;
begin
  select trip_id into v_trip from public.invitations where code = p_code and revoked_at is null;
  if v_trip is null then raise exception 'invalid_invitation'; end if;

  if exists (select 1 from public.trip_memberships
             where trip_id = v_trip and user_id = uid and left_at is null) then
    return v_trip;
  end if;

  begin
    insert into public.trip_memberships (trip_id, user_id, role)
    values (v_trip, uid, 'member')
    returning id into v_membership;
  exception when unique_violation then
    return v_trip; -- a concurrent join already created the open period
  end;

  insert into public.membership_audit_logs (trip_id, membership_id, actor_id, action, after)
  values (v_trip, v_membership, uid, 'join', jsonb_build_object('role', 'member'));
  return v_trip;
end;
$$;

-- Leave now. The last active Admin cannot leave.
create function public.leave_trip(p_trip_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_m public.trip_memberships;
begin
  select * into v_m from public.trip_memberships
  where trip_id = p_trip_id and user_id = uid and left_at is null
  for update;
  if v_m.id is null then raise exception 'not_member'; end if;

  update public.trip_memberships set left_at = now() where id = v_m.id;
  perform private.assert_has_admin(p_trip_id);

  insert into public.membership_audit_logs (trip_id, membership_id, actor_id, action, before, after)
  values (p_trip_id, v_m.id, uid, 'leave',
          jsonb_build_object('left_at', null), jsonb_build_object('left_at', now()));
end;
$$;

-- Admin correction of a past join/leave time, always audited.
-- Periods of the same user may not overlap; times may not be in the future.
create function public.edit_membership_times(
  p_membership_id uuid, p_joined_at timestamptz, p_left_at timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_m public.trip_memberships;
  uid uuid;
begin
  select * into v_m from public.trip_memberships where id = p_membership_id for update;
  if v_m.id is null then raise exception 'not_found'; end if;
  uid := private.require_admin(v_m.trip_id);

  if p_joined_at > now() or p_left_at > now() then raise exception 'future_time'; end if;
  if p_left_at is not null and p_left_at <= p_joined_at then raise exception 'invalid_period'; end if;
  if exists (
    select 1 from public.trip_memberships o
    where o.trip_id = v_m.trip_id and o.user_id = v_m.user_id and o.id <> v_m.id
      and tstzrange(o.joined_at, o.left_at, '[)') && tstzrange(p_joined_at, p_left_at, '[)')
  ) then
    raise exception 'overlapping_period';
  end if;

  update public.trip_memberships set joined_at = p_joined_at, left_at = p_left_at where id = v_m.id;
  perform private.assert_has_admin(v_m.trip_id);

  insert into public.membership_audit_logs (trip_id, membership_id, actor_id, action, before, after)
  values (v_m.trip_id, v_m.id, uid, 'edit_times',
          jsonb_build_object('joined_at', v_m.joined_at, 'left_at', v_m.left_at),
          jsonb_build_object('joined_at', p_joined_at, 'left_at', p_left_at));
end;
$$;

-- Privileges: only signed-in users may call the public functions; helpers stay private.
revoke execute on function
  public.create_trip(text, text, text, date, date, text),
  public.update_trip(uuid, text, text, text, date, date, text),
  public.get_or_create_invitation(uuid),
  public.regenerate_invitation(uuid),
  public.preview_invitation(text),
  public.join_trip(text),
  public.leave_trip(uuid),
  public.edit_membership_times(uuid, timestamptz, timestamptz)
from public, anon;

grant execute on function
  public.create_trip(text, text, text, date, date, text),
  public.update_trip(uuid, text, text, text, date, date, text),
  public.get_or_create_invitation(uuid),
  public.regenerate_invitation(uuid),
  public.preview_invitation(text),
  public.join_trip(text),
  public.leave_trip(uuid),
  public.edit_membership_times(uuid, timestamptz, timestamptz)
to authenticated;

revoke execute on function private.require_user(), private.require_admin(uuid),
  private.assert_has_admin(uuid) from public, anon, authenticated;
