-- Theme ecosystem (docs/proposals/THEME_ECOSYSTEM_PROPOSAL.md, DECISIONS "Theme ecosystem" T1, T6).
-- One preference per user: their master theme ("world"), plus an "auto" light/dark choice that follows
-- the time of day. No new table; the client may update only its own row (existing RLS + column grant).

alter type public.theme_preference add value if not exists 'auto';

create type public.world_theme as enum ('mountain', 'tropical', 'mediterranean', 'cultural', 'aurora');

alter table public.users add column world public.world_theme not null default 'mountain';

grant update (world) on table public.users to authenticated;
