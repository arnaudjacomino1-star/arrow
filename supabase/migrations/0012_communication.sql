-- =====================================================================
-- ARROW ATHLETICS — 0012 : notifications, messagerie, vidéos commentées
-- À lancer dans Supabase > SQL Editor.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Notifications (créées automatiquement par la base)
-- ---------------------------------------------------------------------
create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  kind        text not null,
  title       text not null,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists notif_user_idx on public.notifications (user_id, read_at, created_at desc);
alter table public.notifications enable row level security;
drop policy if exists "notifs: les miennes" on public.notifications;
create policy "notifs: les miennes" on public.notifications
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "notifs: marquer lues" on public.notifications;
create policy "notifs: marquer lues" on public.notifications
  for update to authenticated using (user_id = auth.uid());
drop policy if exists "notifs: supprimer" on public.notifications;
create policy "notifs: supprimer" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- Ajoute une notification (sans doublon du même type dans les 10 dernières minutes)
create or replace function public.notify(p_user uuid, p_kind text, p_title text, p_body text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
  if exists (select 1 from public.notifications where user_id = p_user and kind = p_kind and read_at is null
             and coalesce(link, '') = coalesce(p_link, '') and created_at > now() - interval '10 minutes') then
    return;
  end if;
  insert into public.notifications (user_id, kind, title, body, link) values (p_user, p_kind, p_title, p_body, p_link);
end;
$$;
revoke all on function public.notify(uuid, text, text, text, text) from public;

create or replace function public.coach_name() returns text language sql stable security definer set search_path = public as $$
  select coalesce(full_name, 'Ton coach') from public.profiles where id = auth.uid()
$$;

-- Séance programmée par un coach
create or replace function public.trg_notify_session() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null and new.created_by <> new.user_id then
    perform public.notify(new.user_id, 'seance', 'Nouvelle séance programmée',
      public.coach_name() || ' t''a programmé « ' || new.title || ' » le ' || to_char(new.date, 'DD/MM'), '/seances?d=' || new.date);
  end if;
  return new;
end; $$;
drop trigger if exists notify_session on public.workout_sessions;
create trigger notify_session after insert on public.workout_sessions for each row execute function public.trg_notify_session();

-- Retour sur une séance → l'autre personne
create or replace function public.trg_notify_comment() returns trigger language plpgsql security definer set search_path = public as $$
declare s record;
begin
  select user_id, created_by, title into s from public.workout_sessions where id = new.session_id;
  if new.author_id = s.user_id then
    perform public.notify(c.coach_id, 'retour', 'Retour de séance', public.coach_name() || ' : ' || left(new.body, 120), '/seances/' || new.session_id)
      from public.coach_athletes c where c.athlete_id = s.user_id;
  else
    perform public.notify(s.user_id, 'retour', 'Ton coach a commenté ta séance', left(new.body, 140), '/seances/' || new.session_id);
  end if;
  return new;
end; $$;
drop trigger if exists notify_comment on public.session_comments;
create trigger notify_comment after insert on public.session_comments for each row execute function public.trg_notify_comment();

-- Note du coach visible par l'athlète
create or replace function public.trg_notify_note() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.visible_to_athlete then
    perform public.notify(new.athlete_id, 'note', 'Nouvelle note de ton coach', left(new.body, 140), '/profil');
  end if;
  return new;
end; $$;
drop trigger if exists notify_note on public.coach_notes;
create trigger notify_note after insert on public.coach_notes for each row execute function public.trg_notify_note();

-- Forme du matin basse ou douleur → les coachs
create or replace function public.trg_notify_wellness() returns trigger language plpgsql security definer set search_path = public as $$
declare score numeric;
begin
  score := (coalesce(new.sleep,3) + coalesce(new.energy,3) + coalesce(new.soreness,3) + coalesce(new.stress,3) + coalesce(new.mood,3)) / 5.0;
  if score <= 2.6 or new.pain is not null then
    perform public.notify(c.coach_id, 'forme', '⚠️ Forme basse : ' || coalesce((select full_name from public.profiles where id = new.user_id), 'un athlète'),
      case when new.pain is not null then 'Douleur : ' || new.pain else 'Score ' || round((score - 1) / 4 * 100) || ' %' end,
      '/athletes/' || new.user_id)
      from public.coach_athletes c where c.athlete_id = new.user_id;
  end if;
  return new;
end; $$;
drop trigger if exists notify_wellness on public.wellness_logs;
create trigger notify_wellness after insert or update on public.wellness_logs for each row execute function public.trg_notify_wellness();

-- ---------------------------------------------------------------------
-- 2. Messagerie coach ↔ athlète
-- ---------------------------------------------------------------------
create table if not exists public.messages (
  id            uuid primary key default gen_random_uuid(),
  sender_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id  uuid not null references public.profiles (id) on delete cascade,
  body          text not null check (length(body) between 1 and 4000),
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists messages_pair_idx on public.messages (sender_id, recipient_id, created_at);
create index if not exists messages_recipient_idx on public.messages (recipient_id, read_at);
alter table public.messages enable row level security;
drop policy if exists "messages: lecture" on public.messages;
create policy "messages: lecture" on public.messages
  for select to authenticated using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists "messages: envoi" on public.messages;
create policy "messages: envoi" on public.messages
  for insert to authenticated
  with check (sender_id = auth.uid() and (public.is_coach_of(recipient_id) or public.is_my_coach(recipient_id)));
drop policy if exists "messages: lu" on public.messages;
create policy "messages: lu" on public.messages
  for update to authenticated using (recipient_id = auth.uid());
drop policy if exists "messages: suppression" on public.messages;
create policy "messages: suppression" on public.messages
  for delete to authenticated using (sender_id = auth.uid());

create or replace function public.trg_notify_message() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.notify(new.recipient_id, 'message', 'Message de ' || public.coach_name(), left(new.body, 140), '/messages/' || new.sender_id);
  return new;
end; $$;
drop trigger if exists notify_message on public.messages;
create trigger notify_message after insert on public.messages for each row execute function public.trg_notify_message();

-- ---------------------------------------------------------------------
-- 3. Vidéos d'exécution commentées par le coach
-- ---------------------------------------------------------------------
create table if not exists public.exercise_videos (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  session_exercise_id  uuid references public.session_exercises (id) on delete set null,
  exercise_name        text,
  path                 text not null,         -- chemin dans le bucket « videos »
  note                 text,                  -- message de l'athlète
  coach_comment        text,
  commented_by         uuid references public.profiles (id) on delete set null,
  commented_at         timestamptz,
  created_at           timestamptz not null default now()
);
create index if not exists videos_user_idx on public.exercise_videos (user_id, created_at desc);
alter table public.exercise_videos enable row level security;
drop policy if exists "vidéos: propriétaire" on public.exercise_videos;
create policy "vidéos: propriétaire" on public.exercise_videos
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "vidéos: coach lit" on public.exercise_videos;
create policy "vidéos: coach lit" on public.exercise_videos
  for select to authenticated using (public.is_coach_of(user_id));
drop policy if exists "vidéos: coach commente" on public.exercise_videos;
create policy "vidéos: coach commente" on public.exercise_videos
  for update to authenticated using (public.is_coach_of(user_id));

create or replace function public.trg_notify_video() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify(c.coach_id, 'video', '🎥 Nouvelle vidéo : ' || coalesce(new.exercise_name, 'exercice'),
      coalesce((select full_name from public.profiles where id = new.user_id), 'Un athlète') || coalesce(' — ' || new.note, ''), '/videos?u=' || new.user_id)
      from public.coach_athletes c where c.athlete_id = new.user_id;
  elsif new.coach_comment is distinct from old.coach_comment and new.coach_comment is not null then
    perform public.notify(new.user_id, 'video', 'Ton coach a commenté ta vidéo', left(new.coach_comment, 140), '/videos');
  end if;
  return new;
end; $$;
drop trigger if exists notify_video on public.exercise_videos;
create trigger notify_video after insert or update on public.exercise_videos for each row execute function public.trg_notify_video();

-- Stockage privé : chacun dépose dans videos/<son id>/…, ses coachs peuvent lire
insert into storage.buckets (id, name, public)
values ('videos', 'videos', false)
on conflict (id) do nothing;

drop policy if exists "videos: dépôt perso" on storage.objects;
create policy "videos: dépôt perso" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "videos: lecture perso ou coach" on storage.objects;
create policy "videos: lecture perso ou coach" on storage.objects
  for select to authenticated
  using (bucket_id = 'videos' and ((storage.foldername(name))[1] = auth.uid()::text
         or public.is_coach_of(((storage.foldername(name))[1])::uuid)));
drop policy if exists "videos: suppression perso" on storage.objects;
create policy "videos: suppression perso" on storage.objects
  for delete to authenticated
  using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
