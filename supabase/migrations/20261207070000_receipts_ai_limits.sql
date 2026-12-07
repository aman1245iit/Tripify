-- Phase 10: private receipt photos and daily AI limits.
-- Rules: docs/DECISIONS.md (Receipt storage, AI and OCR provider).
-- Files live in the private Storage bucket "receipts" at <trip_id>/<expense_id>/<random>.<ext>.
-- Anyone who can see the trip can view a receipt; only the payer or an Admin (active member,
-- trip open) can attach, replace or remove one: the same people who may edit the expense.

create table public.expense_receipts (
  expense_id uuid primary key references public.expenses (id),
  trip_id uuid not null references public.trips (id),
  path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/heic')),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  uploaded_by uuid not null references public.users (id),
  uploaded_at timestamptz not null default now()
);

create index expense_receipts_trip_idx on public.expense_receipts (trip_id);

-- Payer or active Admin of an open trip may manage this expense's receipt.
create function private.can_manage_receipt(p_expense_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.expenses e
    join public.trips t on t.id = e.trip_id and t.status = 'active'
    join public.trip_memberships m on m.trip_id = e.trip_id and m.user_id = auth.uid() and m.left_at is null
    where e.id = p_expense_id and (e.payer_id = auth.uid() or m.role = 'admin')
  );
$$;

-- Storage object name -> its expense, only when it has the exact <trip>/<expense>/<file> shape
-- and the expense really belongs to that trip.
-- The pattern is checked before any uuid cast, so malformed names return null instead of erroring.
create function private.receipt_expense(p_name text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_name is null or p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|heic)$' then
    return null;
  end if;
  select e.id into v_id from public.expenses e
  where e.id = split_part(p_name, '/', 2)::uuid and e.trip_id = split_part(p_name, '/', 1)::uuid;
  return v_id;
end;
$$;

create function private.receipt_trip(p_name text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  if p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/' then return null; end if;
  return split_part(p_name, '/', 1)::uuid;
end;
$$;

-- Record (or replace) the receipt after its file is uploaded. Returns the replaced file's path, if any,
-- so the caller can delete it from Storage.
create function public.set_receipt(p_expense_id uuid, p_path text, p_mime text, p_size integer)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_trip uuid;
  v_old text;
begin
  select trip_id into v_trip from public.expenses where id = p_expense_id;
  if v_trip is null or not private.is_trip_member(v_trip) then raise exception 'not_found'; end if;
  if exists (select 1 from public.trips where id = v_trip and status = 'closed') then raise exception 'trip_closed'; end if;
  if not private.can_manage_receipt(p_expense_id) then raise exception 'not_payer_or_admin'; end if;
  if private.receipt_expense(p_path) is distinct from p_expense_id then raise exception 'invalid_receipt'; end if;
  select path into v_old from public.expense_receipts where expense_id = p_expense_id for update;
  insert into public.expense_receipts (expense_id, trip_id, path, mime_type, size_bytes, uploaded_by)
  values (p_expense_id, v_trip, p_path, p_mime, p_size, uid)
  on conflict (expense_id) do update set
    path = excluded.path, mime_type = excluded.mime_type, size_bytes = excluded.size_bytes,
    uploaded_by = excluded.uploaded_by, uploaded_at = now();
  return v_old;
end;
$$;

-- Remove the receipt record; returns its path so the caller deletes the file.
create function public.remove_receipt(p_expense_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_trip uuid;
  v_path text;
begin
  perform private.require_user();
  select trip_id into v_trip from public.expenses where id = p_expense_id;
  if v_trip is null or not private.is_trip_member(v_trip) then raise exception 'not_found'; end if;
  if exists (select 1 from public.trips where id = v_trip and status = 'closed') then raise exception 'trip_closed'; end if;
  if not private.can_manage_receipt(p_expense_id) then raise exception 'not_payer_or_admin'; end if;
  delete from public.expense_receipts where expense_id = p_expense_id returning path into v_path;
  if v_path is null then raise exception 'not_found'; end if;
  return v_path;
end;
$$;

create trigger expense_receipts_trip_open before insert or update or delete on public.expense_receipts
  for each row execute function private.reject_if_trip_closed();
create trigger expense_receipts_signal after insert or update or delete on public.expense_receipts
  for each row execute function private.signal_trip();

-- Daily AI limits ------------------------------------------------------------------------------

create table private.ai_usage (
  user_id uuid not null references public.users (id),
  day date not null,
  kind text not null check (kind in ('receipt_scan', 'trip_suggestions')),
  uses integer not null default 0,
  primary key (user_id, day, kind)
);

-- Counts one use for the caller today (UTC). false once the daily limit is reached.
create function public.consume_ai_quota(p_kind text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := private.require_user();
  v_limit integer := case p_kind when 'receipt_scan' then 20 when 'trip_suggestions' then 10 end;
  v_uses integer;
begin
  if v_limit is null then raise exception 'invalid_status'; end if;
  insert into private.ai_usage (user_id, day, kind, uses)
  values (uid, (now() at time zone 'utc')::date, p_kind, 1)
  on conflict (user_id, day, kind) do update set uses = private.ai_usage.uses + 1
  where private.ai_usage.uses < v_limit
  returning uses into v_uses;
  return v_uses is not null;
end;
$$;

-- Privileges and RLS ----------------------------------------------------------------------------

revoke all on table public.expense_receipts from anon, authenticated;
grant select on table public.expense_receipts to authenticated;
revoke all on table private.ai_usage from public, anon, authenticated;

revoke execute on function
  private.can_manage_receipt(uuid), private.receipt_expense(text), private.receipt_trip(text)
from public, anon, authenticated;
-- Storage policies run as the signed-in user, so these three checks must be callable by them.
grant execute on function
  private.can_manage_receipt(uuid), private.receipt_expense(text), private.receipt_trip(text)
to authenticated;

revoke execute on function
  public.set_receipt(uuid, text, text, integer), public.remove_receipt(uuid), public.consume_ai_quota(text)
from public, anon;
grant execute on function
  public.set_receipt(uuid, text, text, integer), public.remove_receipt(uuid), public.consume_ai_quota(text)
to authenticated;

alter table public.expense_receipts enable row level security;

create policy "expense_receipts: members read" on public.expense_receipts
  for select to authenticated
  using (private.is_trip_member(trip_id));

-- Storage bucket and its policies (skipped where Supabase Storage isn't installed, e.g. local tests).
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('receipts', 'receipts', false, 5242880,
            array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
    on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

    execute $p$
      create policy "receipts: members view" on storage.objects for select to authenticated
      using (bucket_id = 'receipts' and private.is_trip_member(private.receipt_trip(name)))
    $p$;
    execute $p$
      create policy "receipts: payer or admin upload" on storage.objects for insert to authenticated
      with check (bucket_id = 'receipts' and private.can_manage_receipt(private.receipt_expense(name)))
    $p$;
    execute $p$
      create policy "receipts: payer or admin delete" on storage.objects for delete to authenticated
      using (bucket_id = 'receipts' and private.can_manage_receipt(private.receipt_expense(name)))
    $p$;
  end if;
end;
$$;
