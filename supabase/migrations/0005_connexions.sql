-- =====================================================================
--  ARROW ATHLETICS — Phase III-b : connexions directes (Withings, Oura,
--  Polar, Dexcom) + envoi automatique depuis un raccourci iPhone.
--  À lancer APRÈS 0004_phase3.sql (SQL Editor > New query > Run).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. COMPTES CONNECTÉS (jetons d'accès, visibles uniquement par leur propriétaire)
-- ---------------------------------------------------------------------
create table if not exists public.health_connections (
  user_id           uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  provider          text not null check (provider in ('withings', 'oura', 'polar', 'dexcom')),
  access_token      text not null,
  refresh_token     text,
  expires_at        timestamptz,
  external_user_id  text,
  last_sync_at      timestamptz,
  last_error        text,
  created_at        timestamptz not null default now(),
  primary key (user_id, provider)
);

alter table public.health_connections enable row level security;
create policy "connexions: propriétaire" on public.health_connections
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 2. RACCOURCI IPHONE : jeton personnel + fonction d'envoi
-- ---------------------------------------------------------------------
create table if not exists public.health_push_tokens (
  user_id     uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  token_hash  text not null unique,
  created_at  timestamptz not null default now(),
  last_used_at timestamptz
);

alter table public.health_push_tokens enable row level security;
create policy "jeton raccourci: propriétaire" on public.health_push_tokens
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Reçoit les données envoyées par le raccourci (sans session) :
-- le jeton identifie la personne, rien d'autre n'est accessible.
create or replace function public.push_health(p_token text, p_rows jsonb)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare
  uid uuid;
  r jsonb;
  d date;
  n int := 0;
begin
  select user_id into uid from public.health_push_tokens
   where token_hash = encode(digest(p_token, 'sha256'), 'hex');
  if uid is null then
    raise exception 'Jeton invalide';
  end if;

  for r in select * from jsonb_array_elements(p_rows) loop
    d := coalesce((r ->> 'date')::date, current_date);
    if d < current_date - 400 or d > current_date + 1 then
      continue;
    end if;

    insert into public.health_daily (user_id, date, steps, active_kcal, resting_hr, hrv, vo2max, glucose_avg, source, updated_at)
    values (uid, d, (r ->> 'steps')::numeric::int, (r ->> 'active_kcal')::numeric::int, (r ->> 'resting_hr')::numeric,
            (r ->> 'hrv')::numeric, (r ->> 'vo2max')::numeric, (r ->> 'glucose_avg')::numeric, 'raccourci_iphone', now())
    on conflict (user_id, date) do update set
      steps       = coalesce(excluded.steps, health_daily.steps),
      active_kcal = coalesce(excluded.active_kcal, health_daily.active_kcal),
      resting_hr  = coalesce(excluded.resting_hr, health_daily.resting_hr),
      hrv         = coalesce(excluded.hrv, health_daily.hrv),
      vo2max      = coalesce(excluded.vo2max, health_daily.vo2max),
      glucose_avg = coalesce(excluded.glucose_avg, health_daily.glucose_avg),
      source      = 'raccourci_iphone',
      updated_at  = now();

    if (r ->> 'weight_kg') is not null then
      insert into public.body_measurements (user_id, date, weight_kg, notes, external_id)
      values (uid, d, (r ->> 'weight_kg')::numeric, 'Raccourci iPhone', 'sc:' || d)
      on conflict (user_id, external_id) do update set weight_kg = excluded.weight_kg;
    end if;

    if (r ->> 'sleep_min') is not null and (r ->> 'sleep_min')::numeric between 60 and 1200 then
      insert into public.sleep_logs (user_id, date, duration_min, notes, external_id)
      values (uid, d, (r ->> 'sleep_min')::numeric::int, 'Raccourci iPhone', 'sc:' || d)
      on conflict (user_id, external_id) do update set duration_min = excluded.duration_min;
    end if;

    n := n + 1;
  end loop;

  update public.health_push_tokens set last_used_at = now() where user_id = uid;
  return n;
end;
$$;

revoke all on function public.push_health(text, jsonb) from public;
grant execute on function public.push_health(text, jsonb) to anon, authenticated;
