-- =====================================================================
-- ARROW ATHLETICS — 0013 : tennis, Hyrox, WODs CrossFit, clubs
-- À lancer dans Supabase > SQL Editor.
-- =====================================================================

-- Classement FFT sur le profil
alter table public.profiles add column if not exists tennis_ranking text;

-- « Partage-t-on un coach ? » (classements entre athlètes d'un même coach / club)
create or replace function public.shares_coach(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.coach_athletes a join public.coach_athletes b on a.coach_id = b.coach_id
     where a.athlete_id = auth.uid() and b.athlete_id = other
  )
$$;

-- ---------------------------------------------------------------------
-- 1. Tennis : matchs et tournois
-- ---------------------------------------------------------------------
create table if not exists public.tennis_matches (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date              date not null default current_date,
  tournament        text,
  round             text,             -- 1er tour, 1/4, finale, poule…
  match_type        text default 'simple',  -- simple / double
  surface           text,             -- dur, terre, gazon, indoor
  opponent          text,
  opponent_ranking  text,
  my_ranking        text,
  won               boolean not null,
  score             text,             -- "6/4 3/6 7/5"
  duration_min      int,
  stats             jsonb not null default '{}'::jsonb,  -- aces, doubles fautes, % 1re balle…
  notes             text,
  created_at        timestamptz not null default now()
);
create index if not exists tennis_user_idx on public.tennis_matches (user_id, date desc);
alter table public.tennis_matches enable row level security;
drop policy if exists "tennis: propriétaire" on public.tennis_matches;
create policy "tennis: propriétaire" on public.tennis_matches
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "tennis: coach" on public.tennis_matches;
create policy "tennis: coach" on public.tennis_matches
  for all to authenticated using (public.is_coach_of(user_id)) with check (public.is_coach_of(user_id));

-- ---------------------------------------------------------------------
-- 2. Hyrox : simulations (temps par station)
-- ---------------------------------------------------------------------
create table if not exists public.hyrox_sims (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date        date not null default current_date,
  category    text,                 -- open, pro, doubles, relais
  kind        text default 'simulation',  -- simulation / course officielle
  splits      jsonb not null,       -- { run1: 300, ski: 280, … } en secondes
  total_sec   int not null,
  notes       text,
  created_at  timestamptz not null default now()
);
alter table public.hyrox_sims enable row level security;
drop policy if exists "hyrox: propriétaire" on public.hyrox_sims;
create policy "hyrox: propriétaire" on public.hyrox_sims
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "hyrox: coach" on public.hyrox_sims;
create policy "hyrox: coach" on public.hyrox_sims
  for all to authenticated using (public.is_coach_of(user_id)) with check (public.is_coach_of(user_id));

-- ---------------------------------------------------------------------
-- 3. CrossFit : scores des WODs de référence + classement
-- ---------------------------------------------------------------------
create table if not exists public.wod_scores (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  wod         text not null,          -- slug : fran, murph, cindy…
  date        date not null default current_date,
  value       numeric(10,2) not null, -- secondes (For Time) ou reps / tours×100+reps (AMRAP)
  score_text  text not null,          -- "3:45", "18 tours + 7"
  rx          boolean not null default true,
  notes       text,
  created_at  timestamptz not null default now()
);
create index if not exists wod_scores_idx on public.wod_scores (wod, value);
alter table public.wod_scores enable row level security;
drop policy if exists "wods: propriétaire" on public.wod_scores;
create policy "wods: propriétaire" on public.wod_scores
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "wods: lecture cercle" on public.wod_scores;
create policy "wods: lecture cercle" on public.wod_scores
  for select to authenticated using (public.is_coach_of(user_id) or public.shares_coach(user_id) or public.is_my_coach(user_id));

-- Classement d'un WOD : meilleur score de chacun dans mon cercle (moi, mon/mes coachs, leurs athlètes)
create or replace function public.wod_leaderboard(p_wod text, p_lower_is_better boolean)
returns table (user_id uuid, full_name text, avatar_url text, score_text text, value numeric, rx boolean, date date)
language sql stable security definer set search_path = public as $$
  with circle as (
    select auth.uid() as id
    union select athlete_id from public.coach_athletes where coach_id = auth.uid()
    union select coach_id from public.coach_athletes where athlete_id = auth.uid()
    union select b.athlete_id from public.coach_athletes a join public.coach_athletes b on a.coach_id = b.coach_id where a.athlete_id = auth.uid()
  ),
  best as (
    select distinct on (s.user_id) s.user_id, s.score_text, s.value, s.rx, s.date
      from public.wod_scores s join circle c on c.id = s.user_id
     where s.wod = p_wod
     order by s.user_id, s.rx desc, case when p_lower_is_better then s.value else -s.value end
  )
  select b.user_id, p.full_name, p.avatar_url, b.score_text, b.value, b.rx, b.date
    from best b join public.profiles p on p.id = b.user_id
   order by b.rx desc, case when p_lower_is_better then b.value else -b.value end
$$;
grant execute on function public.wod_leaderboard(text, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 4. Clubs : plusieurs coachs, un espace commun
-- ---------------------------------------------------------------------
create table if not exists public.clubs (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  city         text,
  owner_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  invite_code  text unique default upper(substr(md5(random()::text), 1, 6)),
  created_at   timestamptz not null default now()
);
create table if not exists public.club_members (
  club_id    uuid not null references public.clubs (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  club_role  text not null default 'athlete' check (club_role in ('athlete', 'coach', 'manager')),
  joined_at  timestamptz not null default now(),
  primary key (club_id, user_id)
);

create or replace function public.in_club(c uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.club_members where club_id = c and user_id = auth.uid())
$$;
create or replace function public.club_manager(c uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.clubs where id = c and owner_id = auth.uid())
      or exists (select 1 from public.club_members where club_id = c and user_id = auth.uid() and club_role = 'manager')
$$;

alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
drop policy if exists "clubs: lecture membres" on public.clubs;
create policy "clubs: lecture membres" on public.clubs for select to authenticated using (owner_id = auth.uid() or public.in_club(id));
drop policy if exists "clubs: création" on public.clubs;
create policy "clubs: création" on public.clubs for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "clubs: gestion" on public.clubs;
create policy "clubs: gestion" on public.clubs for update to authenticated using (public.club_manager(id));
drop policy if exists "clubs: suppression" on public.clubs;
create policy "clubs: suppression" on public.clubs for delete to authenticated using (owner_id = auth.uid());

drop policy if exists "membres club: lecture" on public.club_members;
create policy "membres club: lecture" on public.club_members for select to authenticated using (public.in_club(club_id) or public.club_manager(club_id));
drop policy if exists "membres club: gestion" on public.club_members;
create policy "membres club: gestion" on public.club_members for all to authenticated using (public.club_manager(club_id)) with check (public.club_manager(club_id));
drop policy if exists "membres club: quitter" on public.club_members;
create policy "membres club: quitter" on public.club_members for delete to authenticated using (user_id = auth.uid());

-- Les membres d'un club voient le nom / la photo des autres membres
drop policy if exists "profil: lecture membres du club" on public.profiles;
create policy "profil: lecture membres du club" on public.profiles for select to authenticated
  using (exists (select 1 from public.club_members a join public.club_members b on a.club_id = b.club_id
                  where a.user_id = auth.uid() and b.user_id = profiles.id));

-- Rejoindre un club avec son code
create or replace function public.join_club(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare c record;
begin
  select * into c from public.clubs where invite_code = upper(trim(p_code));
  if c.id is null then raise exception 'Code club inconnu'; end if;
  insert into public.club_members (club_id, user_id, club_role)
  values (c.id, auth.uid(), case when (select role from public.profiles where id = auth.uid()) in ('coach', 'admin') then 'coach' else 'athlete' end)
  on conflict do nothing;
  return c.name;
end; $$;
grant execute on function public.join_club(text) to authenticated;

-- Le créateur est membre (manager) de son club
create or replace function public.trg_club_owner() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.club_members (club_id, user_id, club_role) values (new.id, new.owner_id, 'manager') on conflict do nothing;
  return new;
end; $$;
drop trigger if exists club_owner on public.clubs;
create trigger club_owner after insert on public.clubs for each row execute function public.trg_club_owner();

-- Un coach du club peut suivre un athlète du club en 1 clic
create or replace function public.club_follow(p_club uuid, p_athlete uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.club_members where club_id = p_club and user_id = auth.uid() and club_role in ('coach', 'manager')) then
    raise exception 'Réservé aux coachs du club';
  end if;
  if not exists (select 1 from public.club_members where club_id = p_club and user_id = p_athlete) then
    raise exception 'Cette personne n''est pas dans le club';
  end if;
  insert into public.coach_athletes (coach_id, athlete_id) values (auth.uid(), p_athlete) on conflict do nothing;
end; $$;
grant execute on function public.club_follow(uuid, uuid) to authenticated;
