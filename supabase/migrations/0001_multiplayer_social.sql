-- HAIKYU Card Arena multiplayer foundation. Apply with Supabase CLI or SQL editor.
-- Game commands remain server-authoritative: clients never update match state directly.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 32),
  avatar_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 48),
  card_ids jsonb not null check (jsonb_typeof(card_ids) = 'array' and jsonb_array_length(card_ids) = 40),
  event_count integer not null default 0 check (event_count between 0 and 8),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index decks_owner_id_idx on public.decks(owner_id);

create table public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (from_id <> to_id)
);
create unique index pending_friend_request_unique
  on public.friend_requests(from_id, to_id) where status = 'pending';

create table public.friendships (
  player_low_id uuid not null references public.profiles(id) on delete cascade,
  player_high_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (player_low_id, player_high_id),
  check (player_low_id < player_high_id)
);

create table public.blocked_users (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  target_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, target_id),
  check (owner_id <> target_id)
);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  deck_id uuid references public.decks(id) on delete set null,
  deck_name text not null,
  match_type text not null check (match_type in ('casual','ranked')),
  turn_timer_seconds integer not null check (turn_timer_seconds between 15 and 180),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled','expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (from_id <> to_id and expires_at > created_at)
);
create unique index pending_outbound_challenge_unique
  on public.challenges(from_id, to_id) where status = 'pending';
create index challenges_inbox_idx on public.challenges(to_id, status, expires_at);

create table public.match_rooms (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid unique references public.challenges(id) on delete set null,
  seed bigint not null,
  status text not null default 'waiting' check (status in ('waiting','active','finished','cancelled')),
  state jsonb not null default '{}'::jsonb,
  state_version integer not null default 0 check (state_version >= 0),
  active_player_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.match_players (
  room_id uuid not null references public.match_rooms(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  seat smallint not null check (seat in (1,2)),
  deck_id uuid references public.decks(id) on delete set null,
  deck_snapshot jsonb not null,
  primary key (room_id, player_id),
  unique (room_id, seat)
);

create table public.match_results (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null unique references public.match_rooms(id) on delete cascade,
  winner_id uuid references public.profiles(id) on delete set null,
  reason text not null check (reason in ('points','concede','timeout','cancelled')),
  summary jsonb not null default '{}'::jsonb,
  finished_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.decks enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.blocked_users enable row level security;
alter table public.challenges enable row level security;
alter table public.match_rooms enable row level security;
alter table public.match_players enable row level security;
alter table public.match_results enable row level security;

create policy "profiles are readable to signed in players" on public.profiles
  for select to authenticated using (true);
create policy "players update only their profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "players create only their profile" on public.profiles
  for insert to authenticated with check (id = auth.uid());

create policy "owners manage their decks" on public.decks
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "public decks are readable" on public.decks
  for select to authenticated using (is_public or owner_id = auth.uid());

create policy "request participants can read" on public.friend_requests
  for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
create policy "send own request" on public.friend_requests
  for insert to authenticated with check (from_id = auth.uid());

create policy "friendship participants can read" on public.friendships
  for select to authenticated using (player_low_id = auth.uid() or player_high_id = auth.uid());
create policy "only owner manages blocks" on public.blocked_users
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "challenge participants can read" on public.challenges
  for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
create policy "sender creates challenge" on public.challenges
  for insert to authenticated with check (from_id = auth.uid());

create policy "room players can read" on public.match_rooms
  for select to authenticated using (exists (
    select 1 from public.match_players where room_id = id and player_id = auth.uid()
  ));
create policy "room players can read seats" on public.match_players
  for select to authenticated using (player_id = auth.uid() or exists (
    select 1 from public.match_players mine where mine.room_id = room_id and mine.player_id = auth.uid()
  ));
create policy "room players can read result" on public.match_results
  for select to authenticated using (exists (
    select 1 from public.match_players where room_id = public.match_results.room_id and player_id = auth.uid()
  ));

-- No client INSERT/UPDATE policy is granted for rooms, seats, results, or game state.
-- Create/accept challenges and all game commands must call SECURITY DEFINER RPCs or
-- an Edge Function that checks auth, deck ownership, turn ownership, and state_version.
