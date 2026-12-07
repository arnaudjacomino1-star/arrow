-- =====================================================================
--  ARROW ATHLETICS — Élèves sans compte + Notes du coach
--  À lancer APRÈS 0002_phase2.sql (SQL Editor > New query > Run).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. ÉLÈVES SANS COMPTE (ex : jeunes de la Galaxie Tennis)
-- ---------------------------------------------------------------------
create table if not exists public.roster_members (
  id              uuid primary key default gen_random_uuid(),
  coach_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  full_name       text not null,
  level           text,             -- ex : galaxie_orange
  birth_year      int check (birth_year between 1900 and 2100),
  parent_contact  text,             -- téléphone / email d'un parent
  created_at      timestamptz not null default now()
);
create index if not exists roster_members_coach_idx on public.roster_members (coach_id);

create table if not exists public.group_roster (
  group_id   uuid not null references public.training_groups (id) on delete cascade,
  roster_id  uuid not null references public.roster_members (id) on delete cascade,
  primary key (group_id, roster_id)
);

create table if not exists public.roster_attendance (
  group_session_id  uuid not null references public.group_sessions (id) on delete cascade,
  roster_id         uuid not null references public.roster_members (id) on delete cascade,
  status            text not null default 'present' check (status in ('present', 'absent', 'excuse', 'retard')),
  comment           text,
  primary key (group_session_id, roster_id)
);

create or replace function public.owns_roster(rid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from public.roster_members where id = rid and coach_id = auth.uid())
$$;

alter table public.roster_members enable row level security;
alter table public.group_roster enable row level security;
alter table public.roster_attendance enable row level security;

create policy "élèves: gestion coach" on public.roster_members
  for all to authenticated
  using (coach_id = auth.uid() or public.is_admin())
  with check (coach_id = auth.uid() and public.is_staff());

create policy "élèves en groupe: gestion coach" on public.group_roster
  for all to authenticated
  using (public.owns_group(group_id))
  with check (public.owns_group(group_id) and public.owns_roster(roster_id));

create policy "présences élèves: gestion coach" on public.roster_attendance
  for all to authenticated
  using (exists (select 1 from public.group_sessions gs where gs.id = group_session_id and public.owns_group(gs.group_id)))
  with check (exists (select 1 from public.group_sessions gs where gs.id = group_session_id and public.owns_group(gs.group_id))
              and public.owns_roster(roster_id));

-- ---------------------------------------------------------------------
-- 2. NOTES DU COACH (suivi général d'une personne)
-- ---------------------------------------------------------------------
create table if not exists public.coach_notes (
  id                  uuid primary key default gen_random_uuid(),
  coach_id            uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  athlete_id          uuid references public.profiles (id) on delete cascade,
  roster_id           uuid references public.roster_members (id) on delete cascade,
  body                text not null check (length(body) between 1 and 4000),
  visible_to_athlete  boolean not null default false,
  created_at          timestamptz not null default now(),
  check ((athlete_id is null) <> (roster_id is null))
);
create index if not exists coach_notes_athlete_idx on public.coach_notes (athlete_id, created_at);
create index if not exists coach_notes_roster_idx on public.coach_notes (roster_id, created_at);

alter table public.coach_notes enable row level security;

create policy "notes: gestion par leur coach" on public.coach_notes
  for all to authenticated
  using (coach_id = auth.uid())
  with check (
    coach_id = auth.uid()
    and (athlete_id is null or public.is_coach_of(athlete_id))
    and (roster_id is null or public.owns_roster(roster_id))
  );

create policy "notes: lecture par l'athlète si partagées" on public.coach_notes
  for select to authenticated using (athlete_id = auth.uid() and visible_to_athlete);
