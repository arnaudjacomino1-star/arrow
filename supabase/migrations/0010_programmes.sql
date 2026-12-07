-- =====================================================================
-- ARROW ATHLETICS — 0010 : séances modèles + cycles (programmes)
-- À lancer dans Supabase > SQL Editor.
-- =====================================================================
-- Le contenu (blocs + exercices) est stocké en JSON : un modèle ou un
-- cycle se recopie ensuite en vraies séances dans le calendrier.

create table if not exists public.session_templates (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title       text not null,
  sport       text,
  content     jsonb not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.programs (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name         text not null,
  description  text,
  sport        text,
  weeks        int not null default 4,
  per_week     int,
  content      jsonb not null,      -- { sessions: [{ week, dow, title, blocks, exercises }] }
  created_at   timestamptz not null default now()
);

alter table public.session_templates enable row level security;
alter table public.programs enable row level security;

drop policy if exists "modèles: propriétaire" on public.session_templates;
create policy "modèles: propriétaire" on public.session_templates
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "cycles: propriétaire" on public.programs;
create policy "cycles: propriétaire" on public.programs
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
