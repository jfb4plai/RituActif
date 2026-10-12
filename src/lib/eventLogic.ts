// Logique pure du mode Événement : aucun accès réseau, testable sans Supabase.
import type { Routine, RoutineStep, RetourValue, RattachementType } from './types';

export type EventStatus = 'a_venir' | 'aujourdhui' | 'passe' | 'archive';

const BRUSSELS_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Brussels',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Date du jour à Bruxelles au format YYYY-MM-DD (en-CA donne ce format). */
export function todayInBrussels(now: Date = new Date()): string {
  return BRUSSELS_DAY.format(now);
}

export function eventStatus(
  event: Pick<Routine, 'date_evenement' | 'archive_at'>,
  today: string
): EventStatus {
  if (event.archive_at) return 'archive';
  if (!event.date_evenement) throw new Error('Événement sans date');
  if (event.date_evenement > today) return 'a_venir';
  if (event.date_evenement === today) return 'aujourdhui';
  return 'passe';
}

export function canRequestRetour(status: EventStatus): boolean {
  return status === 'aujourdhui' || status === 'passe';
}

export function isRetourValid(value: unknown): value is RetourValue {
  return value === 'prevu' || value === 'different';
}

/** Étapes normales par `ordre`, puis l'étape d'aide en dernier, quel que soit son `ordre`. */
export function orderStepsAideLast<T extends Pick<RoutineStep, 'ordre' | 'est_aide'>>(steps: T[]): T[] {
  const normal = steps.filter((s) => !s.est_aide).sort((a, b) => a.ordre - b.ordre);
  const aide = steps.filter((s) => s.est_aide);
  return [...normal, ...aide];
}

export interface GroupedEvents<T> {
  aVenir: T[];
  aujourdhui: T[];
  passes: T[];
  archives: T[];
}

export function groupEvents<T extends Pick<Routine, 'date_evenement' | 'archive_at'>>(
  events: T[],
  today: string
): GroupedEvents<T> {
  const grouped: GroupedEvents<T> = { aVenir: [], aujourdhui: [], passes: [], archives: [] };
  for (const event of events) {
    const status = eventStatus(event, today);
    if (status === 'a_venir') grouped.aVenir.push(event);
    else if (status === 'aujourdhui') grouped.aujourdhui.push(event);
    else if (status === 'passe') grouped.passes.push(event);
    else grouped.archives.push(event);
  }
  const byDateAsc = (a: T, b: T) => (a.date_evenement ?? '').localeCompare(b.date_evenement ?? '');
  grouped.aVenir.sort(byDateAsc);
  grouped.aujourdhui.sort(byDateAsc);
  grouped.passes.sort((a, b) => byDateAsc(b, a));
  grouped.archives.sort((a, b) => byDateAsc(b, a));
  return grouped;
}

export interface DraftStepLike {
  libelle: string;
  pictoUrl: string;
}

export interface EventDraft {
  titre: string;
  date: string;
  rattachementType: RattachementType;
  codeEleve: string;
  steps: DraftStepLike[];
  aide: DraftStepLike;
}

/** Renvoie la première raison qui empêche la création, ou null si le brouillon est complet. */
export function validateEventDraft(draft: EventDraft): string | null {
  if (!draft.titre.trim()) return "Donnez un titre à l'événement pour continuer.";
  if (!draft.date) return "Choisissez la date de l'événement pour continuer.";
  if (draft.rattachementType === 'eleve' && !draft.codeEleve.trim()) {
    return "Saisissez le code élève anonyme pour continuer.";
  }
  if (draft.steps.length === 0) return "Ajoutez au moins une étape avant l'aide pour continuer.";
  const emptyIndex = draft.steps.findIndex((s) => !s.libelle.trim());
  if (emptyIndex !== -1) return `Écrivez la phrase de l'étape ${emptyIndex + 1}.`;
  const missingIndex = draft.steps.findIndex((s) => !s.pictoUrl);
  if (missingIndex !== -1) return `Choisissez un pictogramme pour l'étape ${missingIndex + 1}.`;
  if (!draft.aide.libelle.trim()) return "Décrivez l'aide disponible (« Si j'ai besoin d'aide »).";
  if (!draft.aide.pictoUrl) return "Choisissez un pictogramme pour l'étape d'aide.";
  return null;
}

/** « mercredi 14 octobre 2026 ». Midi local pour éviter tout décalage de fuseau sur une date seule. */
export function formatEventDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-BE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
