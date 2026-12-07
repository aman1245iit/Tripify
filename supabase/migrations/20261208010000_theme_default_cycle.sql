-- Active vs default theme and the day-cycle switch (DECISIONS "Active and default theme", "Day cycle").
-- `world` stays the active theme; `default_world` is shown on signed-out pages and changes only through
-- "Set as default"; `day_cycle` is 'auto' (follow local time) or a fixed period. No new table; the
-- client may update only its own row (existing RLS + column grants).

create type public.day_cycle as enum ('auto', 'sunrise', 'daylight', 'sunset', 'night');

alter table public.users
  add column default_world public.world_theme not null default 'mountain',
  add column day_cycle public.day_cycle not null default 'auto';

-- Until now the one theme preference was also the default; keep that for existing users.
update public.users set default_world = world;

grant update (default_world, day_cycle) on table public.users to authenticated;
