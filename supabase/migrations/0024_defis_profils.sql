-- =====================================================================
-- ARROW ATHLETICS — 0024 : défis entre amis + profil d'un ami
-- À lancer dans Supabase > SQL Editor (après 0023).
-- =====================================================================

-- ---------- Défis ----------
create table if not exists public.challenges (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title        text not null,
  metric       text not null check (metric in ('seances', 'minutes', 'charge', 'manuel')),
  unit         text,                       -- pour « manuel » : km, burpees, tractions…
  target       numeric(12,2),              -- objectif commun (facultatif)
  start_date   date not null default current_date,
  end_date     date not null,
  invite_code  text unique default upper(substr(md5(random()::text), 1, 6)),
  created_at   timestamptz not null default now(),
  check (end_date >= start_date)
);
create table if not exists public.challenge_members (
  challenge_id  uuid not null references public.challenges (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  joined_at     timestamptz not null default now(),
  primary key (challenge_id, user_id)
);
create table if not exists public.challenge_logs (
  id            uuid primary key default gen_random_uuid(),
  challenge_id  uuid not null references public.challenges (id) on delete cascade,
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date          date not null default current_date,
  amount        numeric(10,2) not null check (amount > 0),
  note          text,
  created_at    timestamptz not null default now()
);
create index if not exists challenge_logs_idx on public.challenge_logs (challenge_id, user_id);

create or replace function public.in_challenge(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.challenge_members where challenge_id = c and user_id = auth.uid())
      or exists (select 1 from public.challenges where id = c and owner_id = auth.uid())
$$;

alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.challenge_logs enable row level security;

drop policy if exists "défis: lecture" on public.challenges;
create policy "défis: lecture" on public.challenges for select to authenticated using (owner_id = auth.uid() or public.in_challenge(id));
drop policy if exists "défis: création" on public.challenges;
create policy "défis: création" on public.challenges for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "défis: gestion" on public.challenges;
create policy "défis: gestion" on public.challenges for update to authenticated using (owner_id = auth.uid());
drop policy if exists "défis: suppression" on public.challenges;
create policy "défis: suppression" on public.challenges for delete to authenticated using (owner_id = auth.uid());

drop policy if exists "participants: lecture" on public.challenge_members;
create policy "participants: lecture" on public.challenge_members for select to authenticated using (public.in_challenge(challenge_id));
drop policy if exists "participants: quitter" on public.challenge_members;
create policy "participants: quitter" on public.challenge_members for delete to authenticated
  using (user_id = auth.uid() or exists (select 1 from public.challenges c where c.id = challenge_id and c.owner_id = auth.uid()));

drop policy if exists "saisies: lecture" on public.challenge_logs;
create policy "saisies: lecture" on public.challenge_logs for select to authenticated using (public.in_challenge(challenge_id));
drop policy if exists "saisies: les miennes" on public.challenge_logs;
create policy "saisies: les miennes" on public.challenge_logs for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.in_challenge(challenge_id));

-- Les participants d'un même défi voient le nom et la photo des autres
drop policy if exists "profil: lecture participants défi" on public.profiles;
create policy "profil: lecture participants défi" on public.profiles for select to authenticated
  using (exists (select 1 from public.challenge_members m1 join public.challenge_members m2 on m1.challenge_id = m2.challenge_id
                  where m1.user_id = auth.uid() and m2.user_id = profiles.id));

-- Le créateur devient participant automatiquement
create or replace function public.trg_challenge_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.challenge_members (challenge_id, user_id) values (new.id, new.owner_id) on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists challenge_owner on public.challenges;
create trigger challenge_owner after insert on public.challenges for each row execute function public.trg_challenge_owner();

-- Rejoindre avec un code
create or replace function public.join_challenge(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c uuid;
begin
  select id into c from public.challenges where invite_code = upper(trim(p_code));
  if c is null then return null; end if;
  insert into public.challenge_members (challenge_id, user_id) values (c, auth.uid()) on conflict do nothing;
  return c;
end;
$$;
revoke all on function public.join_challenge(text) from public, anon;
grant execute on function public.join_challenge(text) to authenticated;

-- Inviter un ami (quelqu'un que je suis ou qui me suit) : il est ajouté et notifié
create or replace function public.invite_to_challenge(p_challenge uuid, p_user uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare t text; n text;
begin
  if not public.in_challenge(p_challenge) then return false; end if;
  if not exists (select 1 from public.follows where status = 'accepted'
                  and ((follower_id = auth.uid() and followee_id = p_user) or (followee_id = auth.uid() and follower_id = p_user)))
     and not public.is_coach_of(p_user) then
    return false;
  end if;
  insert into public.challenge_members (challenge_id, user_id) values (p_challenge, p_user) on conflict do nothing;
  select title into t from public.challenges where id = p_challenge;
  select coalesce(full_name, 'Un ami') into n from public.profiles where id = auth.uid();
  perform public.notify(p_user, 'defi', '🏁 ' || n || ' te lance un défi', t, '/defis/' || p_challenge);
  return true;
end;
$$;
revoke all on function public.invite_to_challenge(uuid, uuid) from public, anon;
grant execute on function public.invite_to_challenge(uuid, uuid) to authenticated;

-- Scores : calculés à partir des séances (sans exposer les séances elles-mêmes)
create or replace function public.challenge_scores(p_challenge uuid)
returns table (user_id uuid, full_name text, avatar_url text, score numeric)
language sql stable security definer set search_path = public as $$
  select m.user_id, p.full_name, p.avatar_url,
         coalesce(case c.metric
           when 'seances' then (select count(*) from public.workout_sessions s where s.user_id = m.user_id and s.status = 'faite' and s.date between c.start_date and c.end_date)
           when 'minutes' then (select sum(s.duration_min) from public.workout_sessions s where s.user_id = m.user_id and s.status = 'faite' and s.date between c.start_date and c.end_date)
           when 'charge'  then (select sum(s.duration_min * s.rpe) from public.workout_sessions s where s.user_id = m.user_id and s.status = 'faite' and s.date between c.start_date and c.end_date)
           else (select sum(l.amount) from public.challenge_logs l where l.challenge_id = c.id and l.user_id = m.user_id and l.date between c.start_date and c.end_date)
         end, 0)::numeric as score
    from public.challenges c
    join public.challenge_members m on m.challenge_id = c.id
    join public.profiles p on p.id = m.user_id
   where c.id = p_challenge and public.in_challenge(p_challenge)
   order by score desc
$$;
revoke all on function public.challenge_scores(uuid) from public, anon;
grant execute on function public.challenge_scores(uuid) to authenticated;

-- ---------- Profil d'un ami : records et stats (si je le suis et qu'il partage) ----------
create or replace function public.friend_best_tests(p_user uuid)
returns table (test_type text, best numeric, date date)
language sql stable security definer set search_path = public as $$
  select distinct on (t.test_type) t.test_type, t.value, t.date
    from public.performance_tests t
   where t.user_id = p_user
     and (p_user = auth.uid() or public.is_coach_of(p_user)
          or (public.is_following(p_user) and coalesce((select share_prs from public.profiles where id = p_user), true)))
     and t.test_type <> 'custom'
   order by t.test_type,
            case when t.test_type in ('run_5k','run_10k','run_half','row_2000','ski_1000','hyrox_total','hyrox_run_avg','hyrox_wallballs','cf_fran','cf_grace','cf_helen','cf_murph','sprint_10','sprint_20','t_test')
                 then t.value else -t.value end,
            t.date
$$;
revoke all on function public.friend_best_tests(uuid) from public, anon;
grant execute on function public.friend_best_tests(uuid) to authenticated;

create or replace function public.friend_stats(p_user uuid)
returns table (sessions_total bigint, sessions_30 bigint, minutes_30 bigint, prs_30 bigint, followers bigint, following bigint, main_sport text)
language sql stable security definer set search_path = public as $$
  select
    (select count(*) from public.workout_sessions where user_id = p_user and status = 'faite'),
    (select count(*) from public.workout_sessions where user_id = p_user and status = 'faite' and date > current_date - 30),
    (select coalesce(sum(duration_min), 0) from public.workout_sessions where user_id = p_user and status = 'faite' and date > current_date - 30),
    (select count(*) from public.activities where user_id = p_user and kind <> 'seance' and created_at > now() - interval '30 days'),
    (select count(*) from public.follows where followee_id = p_user and status = 'accepted'),
    (select count(*) from public.follows where follower_id = p_user and status = 'accepted'),
    (select main_sport from public.profiles where id = p_user)
  where p_user = auth.uid() or public.is_coach_of(p_user) or public.is_following(p_user)
$$;
revoke all on function public.friend_stats(uuid) from public, anon;
grant execute on function public.friend_stats(uuid) to authenticated;

grant select, insert, update, delete on public.challenges, public.challenge_members, public.challenge_logs to authenticated;
