-- Speech & Voice Studio — core schema
-- Tables are owned per-user and protected by RLS. Subscription / payment tables are written
-- only by Edge Functions (service role); users can read their own subscription rows.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  data jsonb,                         -- onboarding answers + program state (lib/types.ts Profile)
  data_updated_at timestamptz,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "profiles: update own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Users may only change their own editable columns; plan / pro_until are service-role only.
revoke update on public.profiles from authenticated, anon;
grant update (full_name, avatar_url, data, data_updated_at, updated_at) on public.profiles to authenticated;
revoke insert, delete on public.profiles from authenticated, anon;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- session_logs
-- ---------------------------------------------------------------------------
create table if not exists public.session_logs (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_sec integer not null check (duration_sec >= 0 and duration_sec <= 14400),
  kind text not null check (kind in ('program', 'quick', 'custom')),
  ref_id text not null,
  title text,
  program_week integer,
  exercise_ids text[] not null default '{}',
  completed boolean not null default false,
  fatigue smallint check (fatigue between 0 and 10),
  created_at timestamptz not null default now()
);

create index if not exists session_logs_user_started_idx on public.session_logs (user_id, started_at desc);

alter table public.session_logs enable row level security;

create policy "session_logs: read own" on public.session_logs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "session_logs: insert own" on public.session_logs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "session_logs: update own" on public.session_logs
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "session_logs: delete own" on public.session_logs
  for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- custom_routines
-- ---------------------------------------------------------------------------
create table if not exists public.custom_routines (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  items jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists custom_routines_user_idx on public.custom_routines (user_id);
alter table public.custom_routines enable row level security;

create policy "custom_routines: all own" on public.custom_routines
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- vocab_items (words, tongue twisters, passages)
-- ---------------------------------------------------------------------------
create table if not exists public.vocab_items (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('word', 'twister', 'passage')),
  language text not null check (language in ('hindi', 'english')),
  text text not null check (char_length(text) between 1 and 4000),
  notes text,
  practice_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists vocab_items_user_idx on public.vocab_items (user_id);
alter table public.vocab_items enable row level security;

create policy "vocab_items: all own" on public.vocab_items
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- checkpoints (day 30 / 60 / 90 self re-ratings)
-- ---------------------------------------------------------------------------
create table if not exists public.checkpoints (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week integer not null,
  date timestamptz not null default now(),
  ratings jsonb not null,
  primary key (user_id, week)
);

alter table public.checkpoints enable row level security;

create policy "checkpoints: all own" on public.checkpoints
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- subscriptions + payment_events (Edge Functions / service role only)
-- ---------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  razorpay_subscription_id text not null unique,
  razorpay_plan_id text,
  status text not null,
  current_start timestamptz,
  current_end timestamptz,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_user_idx on public.subscriptions (user_id);
alter table public.subscriptions enable row level security;

create policy "subscriptions: read own" on public.subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  event_id text unique,
  event text not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.payment_events enable row level security;
-- no policies: only the service role can read/write

-- Backfill any pre-existing auth.users rows into public.profiles
insert into public.profiles (id, email, full_name, avatar_url)
select
  id,
  email,
  coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name'),
  raw_user_meta_data ->> 'avatar_url'
from auth.users
on conflict (id) do nothing;
