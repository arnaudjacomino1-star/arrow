-- =====================================================================
-- ARROW ATHLETICS — 0015 : rappels automatiques du matin
-- À lancer dans Supabase > SQL Editor (après 0014).
-- Chaque jour vers 7h30 (heure de Paris) :
--   • « 💪 Séance du jour » pour chaque séance prévue aujourd'hui
--   • « ☀️ Forme du matin » pour les athlètes suivis qui ne l'ont pas remplie
-- =====================================================================

create extension if not exists pg_cron;

create or replace function public.daily_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare
  d date := (now() at time zone 'Europe/Paris')::date;
  n int := 0;
  r record;
begin
  for r in
    select s.id, s.user_id, s.title from public.workout_sessions s
     where s.date = d and s.status = 'prevue'
  loop
    perform public.notify(r.user_id, 'rappel', '💪 Séance du jour', r.title, '/seances/' || r.id);
    n := n + 1;
  end loop;

  for r in
    select distinct c.athlete_id as user_id from public.coach_athletes c
     where not exists (select 1 from public.wellness_logs w where w.user_id = c.athlete_id and w.date = d)
  loop
    perform public.notify(r.user_id, 'rappel', '☀️ Comment tu te sens ce matin ?', '10 secondes pour remplir ta forme du jour.', '/tableau-de-bord');
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.daily_reminders() from public, anon, authenticated;

-- Planification : 6h30 UTC = 7h30 à Paris en hiver (8h30 en été)
do $$
begin
  perform cron.unschedule('arrow-rappels-matin') where exists (select 1 from cron.job where jobname = 'arrow-rappels-matin');
  perform cron.schedule('arrow-rappels-matin', '30 6 * * *', 'select public.daily_reminders()');
end $$;
