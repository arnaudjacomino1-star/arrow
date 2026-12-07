-- =====================================================================
--  ARROW ATHLETICS — Schéma Phase I
--  À coller dans Supabase > SQL Editor > New query, puis "Run".
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. PROFILS & RÔLES (athlete / coach / admin)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  email       text,
  role        text not null default 'athlete' check (role in ('athlete', 'coach', 'admin')),
  sex         text check (sex in ('homme', 'femme')),
  birth_date  date,
  height_cm   numeric(5,1),
  main_sport  text,
  created_at  timestamptz not null default now()
);

-- Reprise de l'ancien schéma ARROW v0 s'il est déjà installé
-- (profils avec prenom / nom et rôle enum 'admin' / 'coach' / 'sportif').
-- Sur une base vide, ce bloc ne fait rien.
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles'
               and column_name = 'role' and udt_name = 'user_role') then
    alter table public.profiles alter column role drop default;
    alter table public.profiles alter column role type text
      using (case role::text when 'sportif' then 'athlete' else role::text end);
    alter table public.profiles alter column role set default 'athlete';
    alter table public.profiles add constraint profiles_role_check
      check (role in ('athlete', 'coach', 'admin'));
  end if;
end $$;

alter table public.profiles
  add column if not exists full_name  text,
  add column if not exists email      text,
  add column if not exists sex        text,
  add column if not exists birth_date date,
  add column if not exists height_cm  numeric(5,1),
  add column if not exists main_sport text,
  add column if not exists created_at timestamptz not null default now();

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'profiles' and column_name = 'prenom') then
    update public.profiles
       set full_name  = coalesce(full_name, nullif(trim(coalesce(prenom, '') || ' ' || coalesce(nom, '')), '')),
           birth_date = coalesce(birth_date, date_naissance);
    update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;
  end if;
end $$;

-- Fonctions utilitaires pour les règles de sécurité (RLS)
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('coach', 'admin'), false)
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

-- Création automatique du profil à l'inscription
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Empêche un utilisateur de se donner lui-même le rôle coach/admin.
-- (Depuis le SQL Editor, auth.uid() est vide : tu peux donc changer les rôles là.)
create or replace function public.protect_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'Seul un admin peut modifier les rôles';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_role on public.profiles;
create trigger profiles_protect_role
  before update on public.profiles
  for each row execute function public.protect_role();

alter table public.profiles enable row level security;

create policy "profil: lecture soi-même ou staff" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());
create policy "profil: modif soi-même ou admin" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 2. CATALOGUE D'EXERCICES
-- ---------------------------------------------------------------------
create table if not exists public.exercises (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  sports             text[] not null default '{}',   -- slugs : musculation, crossfit, hyrox...
  level              text not null default 'debutant',
  description        text,
  instructions       text[] not null default '{}',   -- consignes, étape par étape
  simplifications    text[] not null default '{}',
  progressions       text[] not null default '{}',   -- complexifications
  key_points         text[] not null default '{}',   -- critères de réalisation
  success_criteria   text[] not null default '{}',   -- critères de réussite
  common_mistakes    text[] not null default '{}',   -- erreurs à ne pas faire
  primary_muscles    text[] not null default '{}',
  secondary_muscles  text[] not null default '{}',
  equipment          text[] not null default '{}',
  video_url          text,
  image_url          text,                            -- schéma de l'exercice
  created_by         uuid references public.profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists exercises_sports_idx on public.exercises using gin (sports);
create index if not exists exercises_muscles_idx on public.exercises using gin (primary_muscles);
create index if not exists exercises_level_idx on public.exercises (level);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists exercises_touch on public.exercises;
create trigger exercises_touch before update on public.exercises
  for each row execute function public.touch_updated_at();

alter table public.exercises enable row level security;

create policy "exercices: lecture pour tous les connectés" on public.exercises
  for select to authenticated using (true);
create policy "exercices: ajout staff" on public.exercises
  for insert to authenticated with check (public.is_staff());
create policy "exercices: modif staff" on public.exercises
  for update to authenticated using (public.is_staff());
create policy "exercices: suppression staff" on public.exercises
  for delete to authenticated using (public.is_staff());

-- Stockage des schémas / images d'exercices
insert into storage.buckets (id, name, public)
values ('exercise-media', 'exercise-media', true)
on conflict (id) do nothing;

create policy "media: lecture publique" on storage.objects
  for select using (bucket_id = 'exercise-media');
create policy "media: upload staff" on storage.objects
  for insert to authenticated with check (bucket_id = 'exercise-media' and public.is_staff());
create policy "media: modif staff" on storage.objects
  for update to authenticated using (bucket_id = 'exercise-media' and public.is_staff());
create policy "media: suppression staff" on storage.objects
  for delete to authenticated using (bucket_id = 'exercise-media' and public.is_staff());

-- ---------------------------------------------------------------------
-- 3. SÉANCES (calendrier + historique)
-- ---------------------------------------------------------------------
create table if not exists public.workout_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_by    uuid default auth.uid() references public.profiles (id) on delete set null, -- Phase II : le coach
  title         text not null,
  date          date not null default current_date,
  sport         text,
  duration_min  int check (duration_min between 0 and 1440),
  rpe           int check (rpe between 1 and 10),
  status        text not null default 'prevue' check (status in ('prevue', 'faite', 'annulee')),
  notes         text,
  created_at    timestamptz not null default now()
);
create index if not exists sessions_user_date_idx on public.workout_sessions (user_id, date);

create table if not exists public.session_exercises (
  id           uuid primary key default gen_random_uuid(),
  session_id   uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id  uuid references public.exercises (id) on delete set null,
  custom_name  text,
  position     int not null default 0,
  sets         int,
  reps         text,       -- "10", "8-12", "AMRAP", "400 m"...
  load         text,       -- "80 kg", "70 %", "PDC"...
  rest_sec     int,
  notes        text,
  done         boolean not null default false
);
create index if not exists session_ex_session_idx on public.session_exercises (session_id);

alter table public.workout_sessions enable row level security;
alter table public.session_exercises enable row level security;

create policy "séances: propriétaire" on public.workout_sessions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "exos de séance: propriétaire" on public.session_exercises
  for all to authenticated
  using (exists (select 1 from public.workout_sessions s where s.id = session_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.workout_sessions s where s.id = session_id and s.user_id = auth.uid()));

-- ---------------------------------------------------------------------
-- 4. CORPS : poids, mensurations, composition (%)
-- ---------------------------------------------------------------------
create table if not exists public.body_measurements (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date           date not null default current_date,
  weight_kg      numeric(5,2),
  body_fat_pct   numeric(4,1),
  muscle_pct     numeric(4,1),
  water_pct      numeric(4,1),
  neck_cm        numeric(5,1),
  chest_cm       numeric(5,1),
  waist_cm       numeric(5,1),
  hips_cm        numeric(5,1),
  arm_cm         numeric(5,1),
  thigh_cm       numeric(5,1),
  calf_cm        numeric(5,1),
  notes          text,
  created_at     timestamptz not null default now()
);
create index if not exists body_user_date_idx on public.body_measurements (user_id, date);

alter table public.body_measurements enable row level security;
create policy "corps: propriétaire" on public.body_measurements
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 5. SOMMEIL
-- ---------------------------------------------------------------------
create table if not exists public.sleep_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date           date not null default current_date,   -- date du réveil
  bedtime        time,
  wake_time      time,
  duration_min   int check (duration_min between 0 and 1440),
  quality        int check (quality between 1 and 5),
  awakenings     int check (awakenings >= 0),
  notes          text,
  created_at     timestamptz not null default now()
);
create index if not exists sleep_user_date_idx on public.sleep_logs (user_id, date);

alter table public.sleep_logs enable row level security;
create policy "sommeil: propriétaire" on public.sleep_logs
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 6. NUTRITION
-- ---------------------------------------------------------------------
create table if not exists public.nutrition_profiles (
  user_id         uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  goal            text not null default 'maintien' check (goal in ('perte', 'maintien', 'prise')),
  activity_level  text not null default 'modere' check (activity_level in ('sedentaire', 'leger', 'modere', 'eleve', 'tres_eleve')),
  morphology      text not null default 'mesomorphe' check (morphology in ('ectomorphe', 'mesomorphe', 'endomorphe')),
  sport_type      text not null default 'mixte' check (sport_type in ('force', 'endurance', 'mixte')),
  custom_kcal     int,
  updated_at      timestamptz not null default now()
);

alter table public.nutrition_profiles enable row level security;
create policy "profil nutrition: propriétaire" on public.nutrition_profiles
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Base d'aliments (valeurs pour 100 g). owner_id NULL = aliment commun à tous.
create table if not exists public.foods (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  kcal_100g     numeric(6,1) not null,
  protein_100g  numeric(5,1) not null default 0,
  carbs_100g    numeric(5,1) not null default 0,
  fat_100g      numeric(5,1) not null default 0,
  owner_id      uuid references public.profiles (id) on delete cascade,
  created_at    timestamptz not null default now()
);
create index if not exists foods_name_idx on public.foods (lower(name));

alter table public.foods enable row level security;
create policy "aliments: lecture communs + perso" on public.foods
  for select to authenticated using (owner_id is null or owner_id = auth.uid());
create policy "aliments: ajout perso ou commun par staff" on public.foods
  for insert to authenticated with check (owner_id = auth.uid() or (owner_id is null and public.is_staff()));
create policy "aliments: modif perso ou staff" on public.foods
  for update to authenticated using (owner_id = auth.uid() or (owner_id is null and public.is_staff()));
create policy "aliments: suppression perso ou staff" on public.foods
  for delete to authenticated using (owner_id = auth.uid() or (owner_id is null and public.is_staff()));

-- Journal alimentaire (historique). Les valeurs sont figées au moment de l'ajout.
create table if not exists public.food_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date        date not null default current_date,
  meal        text not null default 'dejeuner' check (meal in ('petit_dejeuner', 'dejeuner', 'collation', 'diner')),
  food_id     uuid references public.foods (id) on delete set null,
  name        text not null,
  grams       numeric(6,1) not null,
  kcal        numeric(7,1) not null default 0,
  protein     numeric(6,1) not null default 0,
  carbs       numeric(6,1) not null default 0,
  fat         numeric(6,1) not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists food_logs_user_date_idx on public.food_logs (user_id, date);

alter table public.food_logs enable row level security;
create policy "journal: propriétaire" on public.food_logs
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
