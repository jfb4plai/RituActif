-- supabase/tests/mode-evenement.sql
-- À exécuter après la migration. Tout est annulé à la fin (rollback).
-- Utilise un utilisateur existant : si la table auth.users est vide, le test s'arrête avec un message.
begin;

do $$
declare
  uid uuid := (select id from auth.users order by created_at limit 1);
  rid uuid;
begin
  if uid is null then
    raise exception 'Aucun utilisateur dans auth.users : impossible de tester';
  end if;

  -- 1. Un événement sans date est refusé.
  begin
    insert into public.ritu_routines (user_id, nom, type_rendu, rattachement_type)
    values (uid, 'test sans date', 'evenement', 'classe');
    raise exception 'ECHEC : événement sans date accepté';
  exception when check_violation then
    raise notice 'OK 1 : événement sans date refusé';
  end;

  -- 2. Un événement avec date est accepté.
  insert into public.ritu_routines (user_id, nom, type_rendu, rattachement_type, date_evenement)
  values (uid, 'test avec date', 'evenement', 'classe', '2026-10-20')
  returning id into rid;
  raise notice 'OK 2 : événement avec date accepté';

  -- 3. Les anciens types restent acceptés sans date.
  insert into public.ritu_routines (user_id, nom, type_rendu, rattachement_type)
  values (uid, 'test séquentiel', 'sequentiel', 'classe');
  raise notice 'OK 3 : type sequentiel toujours accepté';

  -- 4. Un type inconnu est refusé.
  begin
    insert into public.ritu_routines (user_id, nom, type_rendu, rattachement_type)
    values (uid, 'test inconnu', 'inconnu', 'classe');
    raise exception 'ECHEC : type inconnu accepté';
  exception when check_violation then
    raise notice 'OK 4 : type inconnu refusé';
  end;

  -- 5. Une seule étape d'aide par événement.
  insert into public.ritu_steps (routine_id, ordre, libelle, picto_url, picto_source, est_aide)
  values (rid, 0, 'aide 1', 'https://x/1.png', 'arasaac', true);
  begin
    insert into public.ritu_steps (routine_id, ordre, libelle, picto_url, picto_source, est_aide)
    values (rid, 1, 'aide 2', 'https://x/2.png', 'arasaac', true);
    raise exception 'ECHEC : deux étapes d''aide acceptées';
  exception when unique_violation then
    raise notice 'OK 5 : deuxième étape d''aide refusée';
  end;

  -- 6. Les étapes normales ne sont pas limitées.
  insert into public.ritu_steps (routine_id, ordre, libelle, picto_url, picto_source)
  values (rid, 2, 'étape 1', 'https://x/3.png', 'arasaac'),
         (rid, 3, 'étape 2', 'https://x/4.png', 'arasaac');
  raise notice 'OK 6 : plusieurs étapes normales acceptées';

  -- 7. Un retour valide est accepté, un retour inconnu est refusé.
  insert into public.ritu_event_retours (routine_id, retour) values (rid, 'prevu');
  begin
    insert into public.ritu_event_retours (routine_id, retour) values (rid, 'autre');
    raise exception 'ECHEC : retour inconnu accepté';
  exception when check_violation then
    raise notice 'OK 7 : retour inconnu refusé';
  end;

  -- 8. Supprimer l'événement supprime ses étapes et ses retours.
  delete from public.ritu_routines where id = rid;
  if exists (select 1 from public.ritu_steps where routine_id = rid)
     or exists (select 1 from public.ritu_event_retours where routine_id = rid) then
    raise exception 'ECHEC : cascade incomplète';
  end if;
  raise notice 'OK 8 : cascade complète';
end $$;

rollback;
