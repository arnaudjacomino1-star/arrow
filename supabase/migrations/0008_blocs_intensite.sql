-- =====================================================================
-- ARROW ATHLETICS — 0008 : blocs (AMRAP, EMOM, Tabata…) + prescription
--                          en % 1RM / RPE / RIR + objectif par exercice
-- À lancer dans Supabase > SQL Editor (après 0001 → 0007).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Blocs d'une séance (WOD, circuits, intervalles…)
-- ---------------------------------------------------------------------
create table if not exists public.session_blocks (
  id            uuid primary key default gen_random_uuid(),
  session_id    uuid not null references public.workout_sessions (id) on delete cascade,
  position      int not null default 0,
  name          text,               -- "A", "WOD", "Finisher"…
  format        text not null default 'series',
                                    -- series, superset, amrap, emom, tabata, for_time,
                                    -- rft, chipper, intervals, death_by, ladder
  duration_sec  int,                -- AMRAP / EMOM
  interval_sec  int,                -- EMOM (60 = chaque minute), Death by
  work_sec      int,                -- Tabata / intervalles
  rest_sec      int,
  rounds        int,
  cap_sec       int,                -- time cap (For Time…)
  description   text,               -- "21-15-9 Thrusters 43/30 kg + Pull-ups"
  score         text,               -- résultat : "7 tours + 12", "8:42"…
  created_at    timestamptz not null default now()
);
create index if not exists session_blocks_session_idx on public.session_blocks (session_id, position);

alter table public.session_blocks enable row level security;
drop policy if exists "blocs: accès séance" on public.session_blocks;
create policy "blocs: accès séance" on public.session_blocks
  for all to authenticated
  using (public.can_access_session(session_id))
  with check (public.can_access_session(session_id));

-- ---------------------------------------------------------------------
-- 2. Exercices de séance : bloc, objectif, intensité, tempo
-- ---------------------------------------------------------------------
alter table public.session_exercises
  add column if not exists block_id         uuid references public.session_blocks (id) on delete set null,
  add column if not exists quality          text,          -- force, hypertrophie, echec, puissance…
  add column if not exists intensity_type   text,          -- kg, pct, rpe, rir
  add column if not exists intensity_value  numeric(6,2),
  add column if not exists tempo            text;          -- "3-1-1-0"
create index if not exists session_ex_block_idx on public.session_exercises (block_id);
