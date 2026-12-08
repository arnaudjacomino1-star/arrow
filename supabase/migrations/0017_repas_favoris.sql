-- =====================================================================
-- ARROW ATHLETICS — 0017 : repas favoris (nutrition)
-- À lancer dans Supabase > SQL Editor.
-- =====================================================================
create table if not exists public.meal_favorites (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name        text not null,
  items       jsonb not null,   -- [{ name, food_id, grams, kcal, protein, carbs, fat }]
  created_at  timestamptz not null default now()
);
alter table public.meal_favorites enable row level security;
drop policy if exists "favoris: les miens" on public.meal_favorites;
create policy "favoris: les miens" on public.meal_favorites
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
