-- =====================================================================
-- ARROW ATHLETICS — 0009 : suppression de compte (RGPD)
-- À lancer dans Supabase > SQL Editor.
-- =====================================================================
-- La personne connectée supprime SON compte. Toutes ses données suivent
-- automatiquement (liens « on delete cascade » vers profiles / auth.users).
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then
    raise exception 'Non connecté';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
