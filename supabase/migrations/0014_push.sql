-- =====================================================================
-- ARROW ATHLETICS — 0014 : notifications push sur le téléphone
-- À lancer dans Supabase > SQL Editor, PUIS lancer le petit fichier
-- privé « push-setup.local.sql » (adresse du site + code secret).
-- =====================================================================

-- Extension Supabase qui permet à la base d'appeler une adresse web
create extension if not exists pg_net;

-- Les téléphones / navigateurs abonnés aux notifications
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint    text not null unique,
  user_agent  text,
  created_at  timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "push: les miens" on public.push_subscriptions;
create policy "push: les miens" on public.push_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Réglage privé (adresse du site + code secret partagé avec Vercel). Aucune lecture possible depuis l'appli.
create table if not exists public.push_config (
  id      int primary key default 1 check (id = 1),
  url     text not null,
  secret  text not null
);
alter table public.push_config enable row level security;

-- À chaque nouvelle notification : la base demande au site d'envoyer un « réveil » aux téléphones
create or replace function public.trg_push_notification() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  cfg record;
  eps text[];
begin
  select * into cfg from public.push_config where id = 1;
  if cfg.url is null then return new; end if;
  select array_agg(endpoint) into eps from public.push_subscriptions where user_id = new.user_id;
  if eps is null then return new; end if;
  perform net.http_post(
    url := cfg.url || '/api/push/dispatch',
    body := jsonb_build_object('secret', cfg.secret, 'endpoints', to_jsonb(eps)),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return new;
exception when others then
  return new; -- une panne de push ne doit jamais bloquer l'appli
end;
$$;
drop trigger if exists push_notification on public.notifications;
create trigger push_notification after insert on public.notifications for each row execute function public.trg_push_notification();

-- Le site signale les abonnements expirés (téléphone changé, notifications coupées…)
create or replace function public.push_forget(p_secret text, p_endpoints text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.push_config where id = 1 and secret = p_secret) then
    delete from public.push_subscriptions where endpoint = any (p_endpoints);
  end if;
end;
$$;
revoke all on function public.push_forget(text, text[]) from public;
grant execute on function public.push_forget(text, text[]) to anon, authenticated;
