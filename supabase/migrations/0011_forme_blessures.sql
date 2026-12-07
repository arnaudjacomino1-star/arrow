-- =====================================================================
-- ARROW ATHLETICS — 0011 : forme du matin (wellness) + blessures
-- À lancer dans Supabase > SQL Editor.
-- =====================================================================

-- Questionnaire du matin : chaque note de 1 (très mauvais) à 5 (excellent)
create table if not exists public.wellness_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date        date not null default current_date,
  sleep       int check (sleep between 1 and 5),      -- qualité du sommeil
  energy      int check (energy between 1 and 5),     -- énergie / fatigue
  soreness    int check (soreness between 1 and 5),   -- courbatures (5 = aucune)
  stress      int check (stress between 1 and 5),     -- stress (5 = zen)
  mood        int check (mood between 1 and 5),       -- humeur / motivation
  pain        text,                                   -- douleur signalée
  note        text,
  created_at  timestamptz not null default now(),
  unique (user_id, date)
);
alter table public.wellness_logs enable row level security;
drop policy if exists "forme: propriétaire" on public.wellness_logs;
create policy "forme: propriétaire" on public.wellness_logs
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "forme: lecture coach" on public.wellness_logs;
create policy "forme: lecture coach" on public.wellness_logs
  for select to authenticated using (public.is_coach_of(user_id));

-- Blessures et reprise
create table if not exists public.injuries (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  created_by       uuid default auth.uid() references public.profiles (id) on delete set null,
  zone             text not null,         -- genou, épaule, ischios…
  side             text,                  -- gauche, droite, les deux
  kind             text,                  -- entorse, tendinopathie, déchirure…
  severity         int check (severity between 1 and 3),
  status           text not null default 'active' check (status in ('active', 'reprise', 'guerie')),
  date_start       date not null default current_date,
  expected_return  date,
  date_end         date,
  notes            text,
  created_at       timestamptz not null default now()
);
create index if not exists injuries_user_idx on public.injuries (user_id, status);
alter table public.injuries enable row level security;
drop policy if exists "blessures: propriétaire" on public.injuries;
create policy "blessures: propriétaire" on public.injuries
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "blessures: coach" on public.injuries;
create policy "blessures: coach" on public.injuries
  for all to authenticated using (public.is_coach_of(user_id)) with check (public.is_coach_of(user_id));
