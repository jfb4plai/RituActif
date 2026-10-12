// Accès Supabase du mode Événement. La logique pure est dans eventLogic.ts.
import { supabase } from './supabase';
import type { EventRetour, PictoSource, RattachementType, RetourValue, Routine } from './types';

type Client = typeof supabase;

export interface EventStepInput {
  libelle: string;
  pictoUrl: string;
  pictoSource: PictoSource;
}

export interface CreateEventParams {
  titre: string;
  date: string;
  rattachementType: RattachementType;
  rattachementCodeEleve?: string;
  steps: EventStepInput[];
  aide: EventStepInput;
}

/** Crée l'événement puis ses étapes (aide en dernier). Si les étapes échouent, l'événement est supprimé. */
export async function createEvent(params: CreateEventParams, client: Client = supabase): Promise<Routine> {
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) throw new Error('Utilisateur non authentifié');

  const { data: routine, error: routineError } = await client
    .from('ritu_routines')
    .insert({
      user_id: userData.user.id,
      nom: params.titre.trim(),
      type_rendu: 'evenement',
      rattachement_type: params.rattachementType,
      rattachement_code_eleve: params.rattachementType === 'eleve' ? params.rattachementCodeEleve ?? null : null,
      config_grille: null,
      afficher_texte_global: true,
      date_evenement: params.date,
    })
    .select()
    .single();
  if (routineError) throw routineError;

  const all = [...params.steps, params.aide];
  const rows = all.map((step, index) => ({
    routine_id: routine.id,
    ordre: index,
    libelle: step.libelle.trim(),
    picto_url: step.pictoUrl,
    picto_source: step.pictoSource,
    est_aide: index === all.length - 1,
  }));

  const { error: stepsError } = await client.from('ritu_steps').insert(rows);
  if (stepsError) {
    await client.from('ritu_routines').delete().eq('id', routine.id);
    throw stepsError;
  }
  return routine as Routine;
}

export async function listEvents(): Promise<Routine[]> {
  const { data, error } = await supabase
    .from('ritu_routines')
    .select('*')
    .eq('type_rendu', 'evenement')
    .order('date_evenement', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Routine[];
}

export async function updateEventDate(routineId: string, date: string): Promise<Routine> {
  const { data, error } = await supabase
    .from('ritu_routines')
    .update({ date_evenement: date })
    .eq('id', routineId)
    .select()
    .single();
  if (error) throw error;
  return data as Routine;
}

export async function setEventArchived(routineId: string, archived: boolean): Promise<Routine> {
  const { data, error } = await supabase
    .from('ritu_routines')
    .update({ archive_at: archived ? new Date().toISOString() : null })
    .eq('id', routineId)
    .select()
    .single();
  if (error) throw error;
  return data as Routine;
}

export async function deleteEvent(routineId: string): Promise<void> {
  const { error } = await supabase.from('ritu_routines').delete().eq('id', routineId);
  if (error) throw error;
}

export async function addRetour(routineId: string, retour: RetourValue): Promise<EventRetour> {
  const { data, error } = await supabase
    .from('ritu_event_retours')
    .insert({ routine_id: routineId, retour })
    .select()
    .single();
  if (error) throw error;
  return data as EventRetour;
}

export async function listRetours(routineId: string): Promise<EventRetour[]> {
  const { data, error } = await supabase
    .from('ritu_event_retours')
    .select('*')
    .eq('routine_id', routineId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as EventRetour[];
}

export async function updateRetourNote(retourId: string, note: string): Promise<EventRetour> {
  const { data, error } = await supabase
    .from('ritu_event_retours')
    .update({ note_enseignant: note.trim() === '' ? null : note })
    .eq('id', retourId)
    .select()
    .single();
  if (error) throw error;
  return data as EventRetour;
}

/** Identifiants des événements qui ont au moins un retour (pour le badge du tableau de bord). */
export async function listRetourRoutineIds(): Promise<Set<string>> {
  const { data, error } = await supabase.from('ritu_event_retours').select('routine_id');
  if (error) throw error;
  return new Set((data ?? []).map((row: { routine_id: string }) => row.routine_id));
}
