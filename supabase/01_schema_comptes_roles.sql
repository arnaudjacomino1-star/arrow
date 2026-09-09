-- ============================================================
-- ARROW — Schéma SQL — Étape 1 : Comptes, Rôles, Structures
-- À coller dans Supabase > SQL Editor > New query > Run
-- ============================================================

-- 1. Table des rôles possibles
create type user_role as enum ('admin', 'coach', 'sportif');

-- 2. Profils utilisateurs
-- Étend la table auth.users fournie automatiquement par Supabase.
-- Chaque compte créé (via Supabase Auth) aura une ligne ici.
create table profiles (
  id uuid references auth.users on delete cascade primary key,
  role user_role not null default 'sportif',
  prenom text,
  nom text,
  date_naissance date,
  telephone text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. Structures (clubs, académies...)
-- Un coach indépendant peut exister sans structure (structure_id = null côté coach).
create table structures (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  description text,
  created_at timestamptz default now()
);

-- 4. Lien Coach <-> Structure (un coach peut appartenir à plusieurs structures)
create table coach_structures (
  coach_id uuid references profiles(id) on delete cascade,
  structure_id uuid references structures(id) on delete cascade,
  primary key (coach_id, structure_id)
);

-- 5. Groupes (ex: "Galaxie jeunes", "Compétition adultes"...)
create table groupes (
  id uuid primary key default gen_random_uuid(),
  structure_id uuid references structures(id) on delete cascade,
  nom text not null,
  description text,
  created_at timestamptz default now()
);

-- 6. Lien Sportif <-> Groupe (un sportif peut être dans plusieurs groupes)
create table sportif_groupes (
  sportif_id uuid references profiles(id) on delete cascade,
  groupe_id uuid references groupes(id) on delete cascade,
  primary key (sportif_id, groupe_id)
);

-- 7. Lien Sportif <-> Coach (many-to-many : plusieurs coachs par sportif)
create table sportif_coachs (
  sportif_id uuid references profiles(id) on delete cascade,
  coach_id uuid references profiles(id) on delete cascade,
  primary key (sportif_id, coach_id)
);

-- 8. Sports pratiqués par le sportif (extensible plus tard)
create table sports (
  id uuid primary key default gen_random_uuid(),
  nom text not null unique -- ex: "Tennis", "Musculation", "Course"
);

create table sportif_sports (
  sportif_id uuid references profiles(id) on delete cascade,
  sport_id uuid references sports(id) on delete cascade,
  primary key (sportif_id, sport_id)
);

-- ============================================================
-- Sécurité (RLS = Row Level Security)
-- Sans ça, n'importe quel compte connecté pourrait lire/modifier
-- les données de tout le monde. On active la sécurité par défaut.
-- ============================================================

alter table profiles enable row level security;
alter table structures enable row level security;
alter table groupes enable row level security;
alter table sportif_groupes enable row level security;
alter table sportif_coachs enable row level security;
alter table sportif_sports enable row level security;

-- Un utilisateur peut voir et modifier son propre profil
create policy "Voir son propre profil"
  on profiles for select
  using (auth.uid() = id);

create policy "Modifier son propre profil"
  on profiles for update
  using (auth.uid() = id);

-- Un coach peut voir les profils des sportifs qui lui sont liés
create policy "Coach voit ses sportifs"
  on profiles for select
  using (
    exists (
      select 1 from sportif_coachs
      where sportif_coachs.sportif_id = profiles.id
      and sportif_coachs.coach_id = auth.uid()
    )
  );

-- Un sportif peut voir ses propres coachs (lecture de la table de liaison)
create policy "Sportif lit ses liens coachs"
  on sportif_coachs for select
  using (auth.uid() = sportif_id or auth.uid() = coach_id);

create policy "Sportif lit ses groupes"
  on sportif_groupes for select
  using (auth.uid() = sportif_id);

create policy "Sportif lit ses sports"
  on sportif_sports for select
  using (auth.uid() = sportif_id);

-- Note : on ajoutera des policies plus fines (admin voit tout, coach gère
-- ses groupes, etc.) au fur et à mesure. On reste volontairement simple
-- pour cette première étape.

-- ============================================================
-- Trigger : créer automatiquement un profil quand un compte est créé
-- ============================================================

create function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, role, prenom, nom)
  values (
    new.id,
    coalesce((new.raw_user_meta_data->>'role')::user_role, 'sportif'),
    new.raw_user_meta_data->>'prenom',
    new.raw_user_meta_data->>'nom'
  );
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
