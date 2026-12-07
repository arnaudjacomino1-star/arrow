-- =====================================================================
--  ARROW ATHLETICS — Phase III-a : santé (import Apple Santé),
--  records & tests, aliments Open Food Facts.
--  À lancer APRÈS 0003_eleves_notes.sql (SQL Editor > New query > Run).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. DONNÉES SANTÉ JOURNALIÈRES (une ligne par jour et par personne)
-- ---------------------------------------------------------------------
create table if not exists public.health_daily (
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date         date not null,
  steps        int,
  active_kcal  int,
  resting_hr   numeric(5,1),   -- FC au repos (bpm)
  hrv          numeric(6,1),   -- VFC SDNN (ms)
  vo2max       numeric(5,1),
  glucose_avg  numeric(6,1),   -- mg/dL
  glucose_min  numeric(6,1),
  glucose_max  numeric(6,1),
  glucose_tir  numeric(5,1),   -- % du temps entre 70 et 180 mg/dL
  source       text not null default 'apple_health',
  updated_at   timestamptz not null default now(),
  primary key (user_id, date)
);

alter table public.health_daily enable row level security;
create policy "santé: propriétaire" on public.health_daily
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "santé: lecture coach" on public.health_daily
  for select to authenticated using (public.is_coach_of(user_id));

-- Identifiant externe pour ne pas créer de doublons lors des imports
alter table public.body_measurements add column if not exists external_id text;
alter table public.sleep_logs        add column if not exists external_id text;
alter table public.workout_sessions  add column if not exists external_id text;
create unique index if not exists body_ext_uidx    on public.body_measurements (user_id, external_id);
create unique index if not exists sleep_ext_uidx   on public.sleep_logs (user_id, external_id);
create unique index if not exists session_ext_uidx on public.workout_sessions (user_id, external_id);

create table if not exists public.health_imports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  source      text not null default 'apple_health',
  days        int,
  workouts    int,
  created_at  timestamptz not null default now()
);
alter table public.health_imports enable row level security;
create policy "imports: propriétaire" on public.health_imports
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 2. RECORDS & TESTS
-- ---------------------------------------------------------------------
create table if not exists public.performance_tests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  test_type   text not null,          -- ex : 1rm_back_squat, vma, hyrox_total
  label       text,                   -- pour les tests personnalisés
  value       numeric(10,2) not null, -- kg, km/h, m, secondes, reps, cm…
  date        date not null default current_date,
  notes       text,
  created_at  timestamptz not null default now()
);
create index if not exists perf_user_type_idx on public.performance_tests (user_id, test_type, date);

alter table public.performance_tests enable row level security;
create policy "records: propriétaire" on public.performance_tests
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "records: coach" on public.performance_tests
  for all to authenticated using (public.is_coach_of(user_id)) with check (public.is_coach_of(user_id));

-- ---------------------------------------------------------------------
-- 3. ALIMENTS : code-barres (Open Food Facts)
-- ---------------------------------------------------------------------
alter table public.foods add column if not exists barcode text;
alter table public.foods add column if not exists brand text;
create index if not exists foods_barcode_idx on public.foods (barcode);
