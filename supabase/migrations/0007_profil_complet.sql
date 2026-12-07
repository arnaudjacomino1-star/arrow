-- =====================================================================
-- ARROW ATHLETICS — 0007 : profil complet, questionnaire santé, photo
-- À lancer dans Supabase > SQL Editor (après 0001 → 0006).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Profil : photo, coordonnées, pratique sportive
-- ---------------------------------------------------------------------
alter table public.profiles
  add column if not exists avatar_url         text,
  add column if not exists phone              text,
  add column if not exists city               text,
  add column if not exists level              text,
  add column if not exists experience_years   numeric(4,1),
  add column if not exists sessions_per_week  int,
  add column if not exists goals              text,
  add column if not exists other_sports       text,
  add column if not exists emergency_name     text,
  add column if not exists emergency_phone    text,
  add column if not exists onboarded_at       timestamptz;

-- ---------------------------------------------------------------------
-- 2. Fiche santé (séparée du profil : plus protégée)
--    Visible par : la personne elle-même, ses coachs (si elle accepte
--    le partage) et les admins.
-- ---------------------------------------------------------------------
create table if not exists public.athlete_health (
  user_id              uuid primary key references public.profiles (id) on delete cascade,
  qaap                 jsonb not null default '{}'::jsonb,   -- réponses oui/non du questionnaire d'aptitude
  conditions           text,   -- pathologies / maladies chroniques
  injuries             text,   -- blessures passées ou actuelles
  surgeries            text,   -- opérations
  medications          text,   -- traitements en cours
  allergies            text,
  contraindications    text,   -- mouvements ou efforts à éviter
  pain_now             text,   -- douleurs actuelles
  doctor_name          text,
  certificate_date     date,   -- date du certificat médical
  other                text,
  share_with_coach     boolean not null default true,
  updated_at           timestamptz not null default now()
);

alter table public.athlete_health enable row level security;

drop policy if exists "santé: propriétaire" on public.athlete_health;
create policy "santé: propriétaire" on public.athlete_health
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "santé: lecture coach si partagé" on public.athlete_health;
create policy "santé: lecture coach si partagé" on public.athlete_health
  for select to authenticated
  using (public.is_admin() or (share_with_coach and public.is_coach_of(user_id)));

-- ---------------------------------------------------------------------
-- 3. Photos de profil (stockage)
--    Chaque personne écrit dans son dossier : avatars/<son id>/...
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

drop policy if exists "avatars: lecture publique" on storage.objects;
create policy "avatars: lecture publique" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars: ajout perso" on storage.objects;
create policy "avatars: ajout perso" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: modif perso" on storage.objects;
create policy "avatars: modif perso" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars: suppression perso" on storage.objects;
create policy "avatars: suppression perso" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
