-- =====================================================================
-- ARROW ATHLETICS — 0023 : abonnés et fil des PR
-- À lancer dans Supabase > SQL Editor.
--   • Chacun a un « code ami » ; on suit quelqu'un avec son code (il accepte).
--   • Les records battus (tests, WODs) et les séances faites apparaissent
--     dans le fil des personnes qui te suivent (réglable dans le profil).
--   • Réactions 🔥 💪 👏 sur le fil, classement entre amis.
-- =====================================================================

-- ---------- Profil : code ami + partage ----------
alter table public.profiles add column if not exists friend_code text;
update public.profiles set friend_code = upper(substr(md5(random()::text || id::text), 1, 6)) where friend_code is null;
alter table public.profiles alter column friend_code set default upper(substr(md5(random()::text), 1, 6));
create unique index if not exists profiles_friend_code_idx on public.profiles (friend_code);
alter table public.profiles add column if not exists share_prs boolean not null default true;
alter table public.profiles add column if not exists share_sessions boolean not null default true;

-- ---------- Abonnements ----------
create table if not exists public.follows (
  follower_id  uuid not null references public.profiles (id) on delete cascade,
  followee_id  uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index if not exists follows_followee_idx on public.follows (followee_id, status);
alter table public.follows enable row level security;

drop policy if exists "abonnements: lecture" on public.follows;
create policy "abonnements: lecture" on public.follows for select to authenticated
  using (follower_id = auth.uid() or followee_id = auth.uid());
drop policy if exists "abonnements: demande" on public.follows;
create policy "abonnements: demande" on public.follows for insert to authenticated
  with check (follower_id = auth.uid() and status = 'pending');
drop policy if exists "abonnements: accepter" on public.follows;
create policy "abonnements: accepter" on public.follows for update to authenticated
  using (followee_id = auth.uid()) with check (followee_id = auth.uid());
drop policy if exists "abonnements: retirer" on public.follows;
create policy "abonnements: retirer" on public.follows for delete to authenticated
  using (follower_id = auth.uid() or followee_id = auth.uid());

create or replace function public.is_following(u uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.follows where follower_id = auth.uid() and followee_id = u and status = 'accepted')
$$;

-- On voit le nom et la photo des personnes avec qui on a un lien d'abonnement (même en attente)
drop policy if exists "profil: lecture abonnements" on public.profiles;
create policy "profil: lecture abonnements" on public.profiles for select to authenticated
  using (exists (select 1 from public.follows f
                  where (f.follower_id = auth.uid() and f.followee_id = profiles.id)
                     or (f.followee_id = auth.uid() and f.follower_id = profiles.id)));

-- Suivre avec un code ami
create or replace function public.follow_by_code(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare t record;
begin
  select id, full_name into t from public.profiles where friend_code = upper(trim(p_code));
  if t.id is null then return null; end if;
  if t.id = auth.uid() then return 'moi'; end if;
  insert into public.follows (follower_id, followee_id) values (auth.uid(), t.id) on conflict do nothing;
  return coalesce(t.full_name, 'Athlète');
end;
$$;
revoke all on function public.follow_by_code(text) from public, anon;
grant execute on function public.follow_by_code(text) to authenticated;

-- Suggestions : mon cercle (même coach, mon coach / mes athlètes, mes clubs), pas encore suivi
create or replace function public.friend_suggestions()
returns table (id uuid, full_name text, avatar_url text)
language sql stable security definer set search_path = public as $$
  with circle as (
    select b.athlete_id as uid from public.coach_athletes a join public.coach_athletes b on a.coach_id = b.coach_id where a.athlete_id = auth.uid()
    union select coach_id from public.coach_athletes where athlete_id = auth.uid()
    union select athlete_id from public.coach_athletes where coach_id = auth.uid()
    union select m2.user_id from public.club_members m1 join public.club_members m2 on m1.club_id = m2.club_id where m1.user_id = auth.uid()
  )
  select p.id, p.full_name, p.avatar_url from public.profiles p
   where p.id in (select uid from circle) and p.id <> auth.uid()
     and not exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = p.id)
   order by p.full_name
   limit 20
$$;
revoke all on function public.friend_suggestions() from public, anon;
grant execute on function public.friend_suggestions() to authenticated;

-- Notifications : demande d'abonnement, demande acceptée
create or replace function public.trg_follow_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if tg_op = 'INSERT' then
    select coalesce(full_name, 'Quelqu''un') into n from public.profiles where id = new.follower_id;
    perform public.notify(new.followee_id, 'ami', '👋 ' || n || ' veut te suivre', 'Accepte pour qu''il/elle voie tes records.', '/amis');
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    select coalesce(full_name, 'Quelqu''un') into n from public.profiles where id = new.followee_id;
    perform public.notify(new.follower_id, 'ami', '✅ ' || n || ' a accepté', 'Ses records apparaissent maintenant dans ton fil.', '/tableau-de-bord');
  end if;
  return new;
end;
$$;
drop trigger if exists follow_notify on public.follows;
create trigger follow_notify after insert or update on public.follows for each row execute function public.trg_follow_notify();

-- ---------- Fil d'activité ----------
create table if not exists public.activities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('pr_test', 'pr_e1rm', 'wod', 'seance')),
  sport       text,
  label       text not null,        -- test, exercice, WOD ou titre de séance
  value       numeric(10,2),
  prev        numeric(10,2),
  text        text,                 -- valeur déjà mise en forme (score WOD, durée…)
  ref_id      text unique,          -- évite les doublons
  created_at  timestamptz not null default now()
);
create index if not exists activities_user_idx on public.activities (user_id, created_at desc);
alter table public.activities enable row level security;
drop policy if exists "fil: lecture" on public.activities;
create policy "fil: lecture" on public.activities for select to authenticated
  using (user_id = auth.uid() or public.is_following(user_id) or public.is_coach_of(user_id));
drop policy if exists "fil: ajout" on public.activities;
create policy "fil: ajout" on public.activities for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "fil: modif" on public.activities;
create policy "fil: modif" on public.activities for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "fil: suppression" on public.activities;
create policy "fil: suppression" on public.activities for delete to authenticated using (user_id = auth.uid());

-- Record battu sur un test (Records, batterie de tests)
create or replace function public.trg_activity_test() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  lower_better boolean := new.test_type in ('run_5k','run_10k','run_half','row_2000','ski_1000','hyrox_total','hyrox_run_avg','hyrox_wallballs','cf_fran','cf_grace','cf_helen','cf_murph','sprint_10','sprint_20','t_test');
  best numeric;
begin
  if not coalesce((select share_prs from public.profiles where id = new.user_id), true) then return new; end if;
  select case when lower_better then min(value) else max(value) end into best
    from public.performance_tests where user_id = new.user_id and test_type = new.test_type and id <> new.id;
  if best is not null and ((lower_better and new.value < best) or (not lower_better and new.value > best)) then
    insert into public.activities (user_id, kind, label, value, prev, ref_id)
    values (new.user_id, 'pr_test', coalesce(new.label, new.test_type), new.value, best, 'test:' || new.id)
    on conflict (ref_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists activity_test on public.performance_tests;
create trigger activity_test after insert on public.performance_tests for each row execute function public.trg_activity_test();

-- WOD : premier score ou meilleur score
create or replace function public.trg_activity_wod() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  lower_better boolean := position(':' in new.score_text) > 0;
  best numeric;
begin
  if not coalesce((select share_prs from public.profiles where id = new.user_id), true) then return new; end if;
  select case when lower_better then min(value) else max(value) end into best
    from public.wod_scores where user_id = new.user_id and wod = new.wod and id <> new.id;
  if best is null or (lower_better and new.value < best) or (not lower_better and new.value > best) then
    insert into public.activities (user_id, kind, sport, label, value, prev, text, ref_id)
    values (new.user_id, 'wod', 'crossfit', new.wod, new.value, best, new.score_text || case when new.rx then ' (Rx)' else '' end, 'wod:' || new.id)
    on conflict (ref_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists activity_wod on public.wod_scores;
create trigger activity_wod after insert on public.wod_scores for each row execute function public.trg_activity_wod();

-- Séance passée en « faite »
create or replace function public.trg_activity_session() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'faite' and (tg_op = 'INSERT' or old.status is distinct from 'faite')
     and coalesce((select share_sessions from public.profiles where id = new.user_id), true) then
    insert into public.activities (user_id, kind, sport, label, value, text, ref_id)
    values (new.user_id, 'seance', new.sport, new.title, new.duration_min, case when new.rpe is not null then 'RPE ' || new.rpe end, 'seance:' || new.id)
    on conflict (ref_id) do nothing;
  end if;
  return new;
end;
$$;
drop trigger if exists activity_session on public.workout_sessions;
create trigger activity_session after insert or update of status on public.workout_sessions for each row execute function public.trg_activity_session();

-- ---------- Réactions ----------
create table if not exists public.activity_reactions (
  activity_id  uuid not null references public.activities (id) on delete cascade,
  user_id      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji        text not null check (emoji in ('🔥', '💪', '👏')),
  created_at   timestamptz not null default now(),
  primary key (activity_id, user_id)
);
alter table public.activity_reactions enable row level security;
drop policy if exists "réactions: lecture" on public.activity_reactions;
create policy "réactions: lecture" on public.activity_reactions for select to authenticated
  using (exists (select 1 from public.activities a where a.id = activity_id));
drop policy if exists "réactions: les miennes" on public.activity_reactions;
create policy "réactions: les miennes" on public.activity_reactions for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.activities a where a.id = activity_id));

create or replace function public.trg_reaction_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare a record; n text;
begin
  select user_id, label into a from public.activities where id = new.activity_id;
  select coalesce(full_name, 'Quelqu''un') into n from public.profiles where id = new.user_id;
  perform public.notify(a.user_id, 'reaction', new.emoji || ' ' || n || ' a réagi', a.label, '/tableau-de-bord');
  return new;
end;
$$;
drop trigger if exists reaction_notify on public.activity_reactions;
create trigger reaction_notify after insert on public.activity_reactions for each row execute function public.trg_reaction_notify();

-- ---------- Classement entre amis sur un test ----------
create or replace function public.friends_leaderboard(p_test text, p_lower_better boolean)
returns table (user_id uuid, full_name text, avatar_url text, best numeric, date date)
language sql stable security definer set search_path = public as $$
  with people as (
    select auth.uid() as uid
    union select followee_id from public.follows where follower_id = auth.uid() and status = 'accepted'
  )
  select distinct on (t.user_id) t.user_id, p.full_name, p.avatar_url, t.value, t.date
    from public.performance_tests t
    join public.profiles p on p.id = t.user_id
   where t.user_id in (select uid from people) and t.test_type = p_test
     and (t.user_id = auth.uid() or p.share_prs)
   order by t.user_id, case when p_lower_better then t.value else -t.value end, t.date
$$;
revoke all on function public.friends_leaderboard(text, boolean) from public, anon;
grant execute on function public.friends_leaderboard(text, boolean) to authenticated;

-- Droits d'accès (déjà donnés automatiquement par Supabase, ici par sécurité)
grant select, insert, update, delete on public.follows, public.activities, public.activity_reactions to authenticated;
