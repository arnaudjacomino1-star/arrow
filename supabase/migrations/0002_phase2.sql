-- =====================================================================
--  ARROW ATHLETICS — Phase II : suivi des athlètes, programmation,
--  groupes, présences et retours.
--  À lancer APRÈS 0001_init.sql (SQL Editor > New query > Run).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. LIENS COACH ↔ ATHLÈTE
-- ---------------------------------------------------------------------
create table if not exists public.coach_athletes (
  coach_id    uuid not null references public.profiles (id) on delete cascade,
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (coach_id, athlete_id),
  check (coach_id <> athlete_id)
);
create index if not exists coach_athletes_athlete_idx on public.coach_athletes (athlete_id);

-- Code d'invitation propre à chaque compte (utilisé par les coachs)
alter table public.profiles
  add column if not exists invite_code text unique default upper(substr(md5(random()::text), 1, 6));
update public.profiles set invite_code = upper(substr(md5(random()::text || id::text), 1, 6)) where invite_code is null;

-- Ce coach (ou un admin) suit-il cet athlète ?
create or replace function public.is_coach_of(athlete uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
      or exists (select 1 from public.coach_athletes where coach_id = auth.uid() and athlete_id = athlete)
$$;

-- Cette personne est-elle un de mes coachs ?
create or replace function public.is_my_coach(coach uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.coach_athletes where coach_id = coach and athlete_id = auth.uid())
$$;

alter table public.coach_athletes enable row level security;
create policy "liens: lecture concernés" on public.coach_athletes
  for select to authenticated using (coach_id = auth.uid() or athlete_id = auth.uid() or public.is_admin());
create policy "liens: ajout par admin" on public.coach_athletes
  for insert to authenticated with check (public.is_admin());
create policy "liens: suppression concernés" on public.coach_athletes
  for delete to authenticated using (coach_id = auth.uid() or athlete_id = auth.uid() or public.is_admin());

-- Le coach ajoute un athlète avec son email
create or replace function public.add_athlete_by_email(athlete_email text)
returns text language plpgsql security definer set search_path = public as $$
declare
  target public.profiles;
begin
  if not public.is_staff() then
    raise exception 'Réservé aux coachs';
  end if;
  select * into target from public.profiles where lower(email) = lower(trim(athlete_email)) limit 1;
  if target.id is null then
    raise exception 'Aucun compte avec cet email. L''athlète doit d''abord créer son compte.';
  end if;
  if target.id = auth.uid() then
    raise exception 'Tu ne peux pas t''ajouter toi-même.';
  end if;
  insert into public.coach_athletes (coach_id, athlete_id) values (auth.uid(), target.id)
  on conflict do nothing;
  return coalesce(target.full_name, target.email);
end;
$$;

-- L'athlète rejoint un coach avec son code
create or replace function public.join_coach(code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  coach public.profiles;
begin
  select * into coach from public.profiles
   where invite_code = upper(trim(code)) and role in ('coach', 'admin') limit 1;
  if coach.id is null then
    raise exception 'Code invalide.';
  end if;
  if coach.id = auth.uid() then
    raise exception 'C''est ton propre code.';
  end if;
  insert into public.coach_athletes (coach_id, athlete_id) values (coach.id, auth.uid())
  on conflict do nothing;
  return coalesce(coach.full_name, coach.email);
end;
$$;

-- Profils : soi-même, admin, ses athlètes, ses coachs
drop policy if exists "profil: lecture soi-même ou staff" on public.profiles;
create policy "profil: lecture soi, admin, coachs et athlètes liés" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.is_coach_of(id) or public.is_my_coach(id));

-- ---------------------------------------------------------------------
-- 2. LE COACH VOIT ET PROGRAMME POUR SES ATHLÈTES
-- ---------------------------------------------------------------------
create policy "séances: coach de l'athlète" on public.workout_sessions
  for all to authenticated using (public.is_coach_of(user_id)) with check (public.is_coach_of(user_id));

create policy "exos de séance: coach de l'athlète" on public.session_exercises
  for all to authenticated
  using (exists (select 1 from public.workout_sessions s where s.id = session_id and public.is_coach_of(s.user_id)))
  with check (exists (select 1 from public.workout_sessions s where s.id = session_id and public.is_coach_of(s.user_id)));

create policy "corps: lecture coach" on public.body_measurements
  for select to authenticated using (public.is_coach_of(user_id));
create policy "sommeil: lecture coach" on public.sleep_logs
  for select to authenticated using (public.is_coach_of(user_id));
create policy "journal: lecture coach" on public.food_logs
  for select to authenticated using (public.is_coach_of(user_id));
create policy "profil nutrition: lecture coach" on public.nutrition_profiles
  for select to authenticated using (public.is_coach_of(user_id));

-- ---------------------------------------------------------------------
-- 3. RETOURS SUR SÉANCE (commentaires coach ↔ athlète)
-- ---------------------------------------------------------------------
create table if not exists public.session_comments (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.workout_sessions (id) on delete cascade,
  author_id   uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body        text not null check (length(body) between 1 and 4000),
  created_at  timestamptz not null default now()
);
create index if not exists session_comments_session_idx on public.session_comments (session_id, created_at);

create or replace function public.can_access_session(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.workout_sessions s
     where s.id = sid and (s.user_id = auth.uid() or public.is_coach_of(s.user_id))
  )
$$;

alter table public.session_comments enable row level security;
create policy "retours: lecture" on public.session_comments
  for select to authenticated using (public.can_access_session(session_id));
create policy "retours: écriture" on public.session_comments
  for insert to authenticated with check (author_id = auth.uid() and public.can_access_session(session_id));
create policy "retours: suppression auteur" on public.session_comments
  for delete to authenticated using (author_id = auth.uid());

-- ---------------------------------------------------------------------
-- 4. GROUPES, SÉANCES COLLECTIVES ET PRÉSENCES
-- ---------------------------------------------------------------------
create table if not exists public.training_groups (
  id           uuid primary key default gen_random_uuid(),
  coach_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name         text not null,
  description  text,
  sport        text,
  created_at   timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id    uuid not null references public.training_groups (id) on delete cascade,
  athlete_id  uuid not null references public.profiles (id) on delete cascade,
  primary key (group_id, athlete_id)
);

create table if not exists public.group_sessions (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.training_groups (id) on delete cascade,
  title       text not null,
  date        date not null default current_date,
  start_time  time,
  plan        text,
  coach_notes text,
  created_at  timestamptz not null default now()
);
create index if not exists group_sessions_group_idx on public.group_sessions (group_id, date);

create table if not exists public.attendance (
  group_session_id  uuid not null references public.group_sessions (id) on delete cascade,
  athlete_id        uuid not null references public.profiles (id) on delete cascade,
  status            text not null default 'present' check (status in ('present', 'absent', 'excuse', 'retard')),
  comment           text,
  primary key (group_session_id, athlete_id)
);

create or replace function public.owns_group(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from public.training_groups where id = gid and coach_id = auth.uid())
$$;

create or replace function public.in_group(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members where group_id = gid and athlete_id = auth.uid())
$$;

alter table public.training_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_sessions enable row level security;
alter table public.attendance enable row level security;

create policy "groupes: lecture" on public.training_groups
  for select to authenticated using (public.owns_group(id) or public.in_group(id));
create policy "groupes: gestion coach" on public.training_groups
  for all to authenticated using (public.owns_group(id)) with check (coach_id = auth.uid() and public.is_staff());

create policy "membres: lecture" on public.group_members
  for select to authenticated using (public.owns_group(group_id) or athlete_id = auth.uid());
create policy "membres: gestion coach" on public.group_members
  for all to authenticated using (public.owns_group(group_id))
  with check (public.owns_group(group_id) and public.is_coach_of(athlete_id));

create policy "séances groupe: lecture" on public.group_sessions
  for select to authenticated using (public.owns_group(group_id) or public.in_group(group_id));
create policy "séances groupe: gestion coach" on public.group_sessions
  for all to authenticated using (public.owns_group(group_id)) with check (public.owns_group(group_id));

create policy "présences: lecture" on public.attendance
  for select to authenticated
  using (athlete_id = auth.uid()
         or exists (select 1 from public.group_sessions gs where gs.id = group_session_id and public.owns_group(gs.group_id)));
create policy "présences: gestion coach" on public.attendance
  for all to authenticated
  using (exists (select 1 from public.group_sessions gs where gs.id = group_session_id and public.owns_group(gs.group_id)))
  with check (exists (select 1 from public.group_sessions gs where gs.id = group_session_id and public.owns_group(gs.group_id)));
