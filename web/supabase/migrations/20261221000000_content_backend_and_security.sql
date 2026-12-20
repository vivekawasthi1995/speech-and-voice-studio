-- Speech & Voice Studio — Backend Content Bank & Multi-Tier Billing Schema
-- Moves the 71-exercise bank, 10 practice passages, and 6 safety rules strictly to the backend.
-- Direct PostgREST reads are restricted by RLS to active Pro subscribers only;
-- non-Pro / guest routine generation runs through the `get-routine` Edge Function.

create table if not exists public.exercises (
  id text primary key,
  name text not null,
  hindi_name text not null,
  language_priority text not null,
  primary_bottleneck text not null,
  secondary_bottlenecks text[] not null default '{}',
  category text not null,
  routine_phase text not null,
  target_professions text[] not null default '{}',
  difficulty text not null check (difficulty in ('Beginner', 'Intermediate', 'Advanced')),
  min_duration_sec integer not null,
  recommended_duration_min integer not null,
  instructions text not null,
  exact_drill_text_or_ratios text not null,
  mechanism text not null,
  common_mistakes_and_safety text not null,
  contraindications text[] not null default '{}',
  safe_swap_id text,
  diagnostic_links text[] not null default '{}',
  source_name text not null,
  source_url text not null,
  is_loud boolean not null default false
);

create index if not exists exercises_phase_idx on public.exercises (routine_phase);
create index if not exists exercises_bottleneck_idx on public.exercises (primary_bottleneck);

alter table public.exercises enable row level security;

create or replace function public.is_active_pro()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.plan = 'pro'
      and p.pro_until > now()
  );
$$;

revoke execute on function public.is_active_pro() from public, anon;
grant execute on function public.is_active_pro() to authenticated;

drop policy if exists "exercises: pro read only" on public.exercises;
create policy "exercises: pro read only" on public.exercises
  for select to authenticated using (public.is_active_pro());

create table if not exists public.passages (
  passage_id text primary key,
  language text not null,
  target_exercise_ids text[] not null default '{}',
  skill_focus text not null,
  difficulty text not null,
  duration_sec integer not null,
  delivery_cue text not null,
  payload jsonb not null
);

alter table public.passages enable row level security;

drop policy if exists "passages: pro read only" on public.passages;
create policy "passages: pro read only" on public.passages
  for select to authenticated using (public.is_active_pro());

create table if not exists public.safety_rules (
  flag text primary key,
  block_ids text[] not null default '{}',
  swap_to text[] not null default '{}'
);

alter table public.safety_rules enable row level security;

drop policy if exists "safety_rules: authenticated read" on public.safety_rules;
create policy "safety_rules: authenticated read" on public.safety_rules
  for select to authenticated using (true);

-- Multi-tier INR / USD billing metadata on subscriptions
alter table public.subscriptions
  add column if not exists currency text not null default 'INR' check (currency in ('INR', 'USD')),
  add column if not exists billing_interval text not null default 'monthly' check (billing_interval in ('monthly', 'quarterly', 'yearly'));
