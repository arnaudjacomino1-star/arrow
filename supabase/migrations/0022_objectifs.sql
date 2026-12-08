-- =====================================================================
-- ARROW ATHLETICS — 0022 : objectifs personnels
-- À lancer dans Supabase > SQL Editor.
-- Un objectif peut être relié à un test (ex : Back squat 1RM ≥ 100 kg) :
-- dès qu'un résultat l'atteint, il est validé automatiquement et une
-- notification part (athlète + coach).
-- =====================================================================

create table if not exists public.goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_by    uuid default auth.uid() references public.profiles (id) on delete set null,
  title         text not null,
  test_type     text,                    -- lien avec performance_tests (facultatif)
  target_value  numeric(10,2),
  higher        boolean not null default true,  -- true : plus c'est haut mieux c'est (kg, reps) ; false : temps
  deadline      date,
  achieved_at   timestamptz,
  created_at    timestamptz not null default now()
);
create index if not exists goals_user_idx on public.goals (user_id, achieved_at);

alter table public.goals enable row level security;
drop policy if exists "objectifs: propriétaire" on public.goals;
create policy "objectifs: propriétaire" on public.goals
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "objectifs: coach de l'athlète" on public.goals;
create policy "objectifs: coach de l'athlète" on public.goals
  for all to authenticated using (public.is_coach_of(user_id)) with check (public.is_coach_of(user_id));

-- Validation automatique quand un test atteint l'objectif
create or replace function public.trg_goal_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  g record;
  c record;
begin
  for g in
    select * from public.goals
     where user_id = new.user_id and achieved_at is null and test_type = new.test_type and target_value is not null
       and ((higher and new.value >= target_value) or (not higher and new.value <= target_value))
  loop
    update public.goals set achieved_at = now() where id = g.id;
    -- l'athlète (même s'il a saisi le résultat lui-même)
    insert into public.notifications (user_id, kind, title, body, link)
    values (g.user_id, 'objectif', '🎯 Objectif atteint !', g.title, '/objectifs');
    -- ses coachs
    for c in select coach_id from public.coach_athletes where athlete_id = g.user_id loop
      perform public.notify(c.coach_id, 'objectif', '🎯 Objectif atteint',
        coalesce((select full_name from public.profiles where id = g.user_id), 'Un athlète') || ' : ' || g.title,
        '/objectifs?u=' || g.user_id);
    end loop;
  end loop;
  return new;
end;
$$;

drop trigger if exists goal_check on public.performance_tests;
create trigger goal_check after insert on public.performance_tests
  for each row execute function public.trg_goal_check();
