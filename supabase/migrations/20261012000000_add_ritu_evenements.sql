-- rituactif/supabase/migrations/20261012000000_add_ritu_evenements.sql
-- Mode Événement : scénario d'anticipation d'un événement ponctuel.

-- 1. Nouveau type de rendu. On supprime toute contrainte CHECK qui porte sur type_rendu,
--    quel que soit son nom, sauf celle de la date d'événement (recréée plus bas), puis on
--    recrée la contrainte avec quatre valeurs. Toutes les lignes existantes respectent déjà
--    les trois anciennes valeurs, donc la nouvelle contrainte les accepte.
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.ritu_routines'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%type_rendu%'
      and conname <> 'ritu_routines_evenement_date_check'
  loop
    execute format('alter table public.ritu_routines drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.ritu_routines
  add constraint ritu_routines_type_rendu_check
  check (type_rendu in ('sequentiel', 'emploi_du_temps', 'grille', 'evenement'));

alter table public.ritu_routines add column if not exists date_evenement date;
alter table public.ritu_routines add column if not exists archive_at timestamptz;

alter table public.ritu_routines drop constraint if exists ritu_routines_evenement_date_check;
alter table public.ritu_routines
  add constraint ritu_routines_evenement_date_check
  check (type_rendu <> 'evenement' or date_evenement is not null);

-- 2. Étape d'aide : au plus une par événement.
alter table public.ritu_steps add column if not exists est_aide boolean not null default false;
create unique index if not exists ritu_steps_une_aide_par_routine
  on public.ritu_steps (routine_id) where est_aide;

-- 3. Retours de l'élève.
create table if not exists public.ritu_event_retours (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.ritu_routines(id) on delete cascade,
  retour text not null check (retour in ('prevu', 'different')),
  note_enseignant text,
  created_at timestamptz not null default now()
);

alter table public.ritu_event_retours enable row level security;

create policy "ritu_event_retours_owner_all" on public.ritu_event_retours
  for all
  using (
    exists (
      select 1 from public.ritu_routines r
      where r.id = ritu_event_retours.routine_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.ritu_routines r
      where r.id = ritu_event_retours.routine_id and r.user_id = auth.uid()
    )
  );

-- Grants Data API (obligatoires pour toute nouvelle table). Pas d'accès anon : rien n'est public.
grant select, insert, update, delete on public.ritu_event_retours to authenticated;
grant select, insert, update, delete on public.ritu_event_retours to service_role;

-- 4. Purge au 1er septembre, même mécanisme que ritu_purge_phrases_log.
create or replace function public.ritu_purge_event_retours() returns void
language sql
security definer
set search_path = public
as $$
  delete from public.ritu_event_retours
  where created_at < public.ritu_current_school_year_start();
$$;

revoke all on function public.ritu_purge_event_retours() from public;
revoke all on function public.ritu_purge_event_retours() from anon, authenticated;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'ritu-purge-event-retours-daily') then
    perform cron.unschedule('ritu-purge-event-retours-daily');
  end if;
end $$;

select cron.schedule(
  'ritu-purge-event-retours-daily',
  '15 3 * * *',
  $$select public.ritu_purge_event_retours();$$
);
