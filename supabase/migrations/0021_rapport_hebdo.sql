-- =====================================================================
-- ARROW ATHLETICS — 0021 : rapport hebdo du lundi
-- À lancer dans Supabase > SQL Editor (après 0015).
-- Chaque lundi vers 8h (heure de Paris), une notification « 📊 Ton rapport
-- de la semaine » pour chaque personne qui a eu au moins une séance
-- (faite ou prévue) la semaine précédente. La notification push part toute
-- seule grâce au déclencheur installé en 0014.
-- =====================================================================

create extension if not exists pg_cron;

create or replace function public.weekly_reports() returns int
language plpgsql security definer set search_path = public as $$
declare
  d date := (now() at time zone 'Europe/Paris')::date;
  lundi date := d - ((extract(isodow from d)::int + 6) % 7) - 7;  -- lundi de la semaine passée
  dimanche date := lundi + 6;
  n int := 0;
  r record;
begin
  for r in
    select s.user_id,
           count(*) filter (where s.status = 'faite') as faites,
           count(*) filter (where s.status <> 'annulee') as prevues,
           coalesce(sum(s.duration_min) filter (where s.status = 'faite'), 0) as minutes
      from public.workout_sessions s
     where s.date between lundi and dimanche
     group by s.user_id
  loop
    perform public.notify(
      r.user_id, 'rapport', '📊 Ton rapport de la semaine',
      r.faites || ' séance(s) faite(s) sur ' || r.prevues || ' · ' || r.minutes || ' min d''entraînement',
      '/rapport?w=' || to_char(lundi, 'YYYY-MM-DD'));
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.weekly_reports() from public, anon, authenticated;

-- Planification : le lundi à 7h UTC = 8h à Paris en hiver (9h en été)
do $$
begin
  perform cron.unschedule('arrow-rapport-hebdo') where exists (select 1 from cron.job where jobname = 'arrow-rapport-hebdo');
  perform cron.schedule('arrow-rapport-hebdo', '0 7 * * 1', 'select public.weekly_reports()');
end $$;
