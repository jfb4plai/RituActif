import { useEffect, useState } from 'react';
import { getRoutineWithSteps } from '../../lib/routines';
import { deleteEvent, listRetours, setEventArchived, updateEventDate, updateRetourNote } from '../../lib/events';
import {
  canRequestRetour,
  eventStatus,
  formatEventDate,
  orderStepsAideLast,
  todayInBrussels,
  type EventStatus,
} from '../../lib/eventLogic';
import type { EventRetour, Routine, RoutineStep } from '../../lib/types';
import { ExportButton } from '../PlancheView/ExportButton';
import { FormField } from '../FormField';
import { ReserveNotice } from './ReserveNotice';

interface EventDetailProps {
  routineId: string;
  onBack: () => void;
  onOpenStudent: (routineId: string) => void;
  onOpenRetour: (routineId: string) => void;
  onUseAsModel: (routineId: string) => void;
  onDeleted: () => void;
}

const STATUS_LABELS: Record<EventStatus, string> = {
  a_venir: 'À venir',
  aujourdhui: "Aujourd'hui",
  passe: 'Passé',
  archive: 'Archivé',
};

const RETOUR_LABELS = { prevu: 'Comme prévu', different: 'Différent' } as const;

export function EventDetail({
  routineId,
  onBack,
  onOpenStudent,
  onOpenRetour,
  onUseAsModel,
  onDeleted,
}: EventDetailProps) {
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [steps, setSteps] = useState<RoutineStep[]>([]);
  const [retours, setRetours] = useState<EventRetour[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [newDate, setNewDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getRoutineWithSteps(routineId), listRetours(routineId)])
      .then(([{ routine: r, steps: rows }, retourRows]) => {
        setRoutine(r);
        setSteps(orderStepsAideLast(rows));
        setRetours(retourRows);
        setNotes(Object.fromEntries(retourRows.map((x) => [x.id, x.note_enseignant ?? ''])));
        setNewDate(r.date_evenement ?? '');
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : 'Erreur de chargement'))
      .finally(() => setLoading(false));
  }, [routineId]);

  const backButton = (
    <button type="button" onClick={onBack} className="text-sm text-[var(--text3)] mb-4">
      ← Retour
    </button>
  );

  const run = async (action: () => Promise<void>) => {
    setActionError(null);
    try {
      await action();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "L'action a échoué");
    }
  };

  if (loading) return <p aria-live="polite">Chargement...</p>;
  if (loadError) {
    return (
      <div className="plai-section">
        {backButton}
        <p role="alert">{loadError}</p>
      </div>
    );
  }
  if (!routine || routine.type_rendu !== 'evenement') {
    return (
      <div className="plai-section">
        {backButton}
        <p aria-live="polite">Événement introuvable.</p>
      </div>
    );
  }

  const status = eventStatus(routine, todayInBrussels());
  const retourAllowed = canRequestRetour(status);

  return (
    <div className="plai-section">
      {backButton}

      <div id="event-export-root" className="plai-card" style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '12pt' }}>
        <h1 className="font-serif text-xl mb-1">{routine.nom}</h1>
        <p className="mb-3">
          {routine.date_evenement ? formatEventDate(routine.date_evenement) : ''}
          {routine.rattachement_code_eleve ? ` · ${routine.rattachement_code_eleve}` : ''}
        </p>
        <ol className="flex flex-col gap-3" style={{ listStyle: 'none', padding: 0 }}>
          {steps.map((step) => (
            <li key={step.id} className="flex items-center gap-3">
              <img src={step.picto_url} alt="" style={{ width: 56, height: 56, objectFit: 'contain' }} />
              <span>
                {step.est_aide && <strong>Si j'ai besoin d'aide : </strong>}
                {step.libelle}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-4">
          <ReserveNotice />
        </div>
        <footer className="mt-4 flex items-center gap-2">
          <img src="/plai-logo.jpg" alt="PLAI" style={{ height: 24 }} />
        </footer>
      </div>

      <div className="plai-card mt-4">
        <p className="mb-3">
          <strong>Statut :</strong> {STATUS_LABELS[status]}
        </p>

        <div className="flex gap-2 flex-wrap">
          <button className="plai-btn" type="button" onClick={() => onOpenStudent(routine.id)}>
            Ouvrir le mode élève
          </button>
          <button
            className="plai-btn"
            type="button"
            disabled={!retourAllowed}
            onClick={() => onOpenRetour(routine.id)}
          >
            Demander le retour de l'élève
          </button>
          <button className="plai-btn" type="button" onClick={() => onUseAsModel(routine.id)}>
            Reprendre comme modèle
          </button>
        </div>
        {!retourAllowed && (
          <p className="text-xs text-[var(--text3)] mt-1">
            {status === 'a_venir'
              ? "Le retour se demande à partir du jour de l'événement."
              : "Un événement archivé n'accepte plus de nouveau retour. Désarchivez-le pour en demander un."}
          </p>
        )}

        <div className="mt-4 flex gap-2 items-end flex-wrap">
          <FormField
            label="Modifier la date"
            help="Utile si l'événement est déplacé. Les étapes ne changent pas."
            style={{ marginBottom: 0 }}
          >
            <input className="plai-input" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          </FormField>
          <button
            className="plai-btn"
            type="button"
            disabled={!newDate || newDate === routine.date_evenement}
            onClick={() => run(async () => setRoutine(await updateEventDate(routine.id, newDate)))}
          >
            Enregistrer la date
          </button>
        </div>

        <div className="mt-4 flex gap-2 flex-wrap">
          <button
            className="plai-btn"
            type="button"
            onClick={() => run(async () => setRoutine(await setEventArchived(routine.id, !routine.archive_at)))}
          >
            {routine.archive_at ? 'Désarchiver' : 'Archiver'}
          </button>
          <button
            type="button"
            className="text-sm"
            style={{ color: 'var(--error, #b00020)', cursor: 'pointer' }}
            onClick={() => {
              if (!window.confirm('Supprimer définitivement cet événement et ses retours ?')) return;
              run(async () => {
                await deleteEvent(routine.id);
                onDeleted();
              });
            }}
          >
            Supprimer l'événement
          </button>
        </div>

        {actionError && (
          <div className="plai-error mt-2" role="alert">
            {actionError}
          </div>
        )}
      </div>

      <ExportButton targetId="event-export-root" fileName={routine.nom} />

      <div className="plai-card mt-4">
        <h2 className="font-serif text-lg mb-2">Retours de l'élève</h2>
        <p className="text-xs text-[var(--text3)] mb-2">
          Une information pour ajuster le prochain scénario. L'outil n'en tire aucune conclusion sur l'élève.
        </p>
        {retours.length === 0 ? (
          <div className="plai-empty">Aucun retour pour l'instant.</div>
        ) : (
          <ul className="flex flex-col gap-3">
            {retours.map((r) => (
              <li key={r.id} className="border rounded-lg p-2" style={{ borderColor: 'var(--border)' }}>
                <strong>{RETOUR_LABELS[r.retour]}</strong>
                <span className="text-sm text-[var(--text3)] ml-2">
                  {new Date(r.created_at).toLocaleString('fr-BE')}
                </span>
                <FormField
                  label="Votre note (facultative)"
                  help="Ce qui s'est passé, ce que vous ajusterez. Visible uniquement par vous."
                  style={{ marginTop: 8, marginBottom: 0 }}
                >
                  <textarea
                    className="plai-input"
                    rows={2}
                    placeholder='ex: "Le remplaçant est arrivé en retard, il a fallu attendre 10 minutes dans le couloir."'
                    value={notes[r.id] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  />
                </FormField>
                <button
                  className="plai-btn mt-2"
                  type="button"
                  disabled={(notes[r.id] ?? '') === (r.note_enseignant ?? '')}
                  onClick={() =>
                    run(async () => {
                      const updated = await updateRetourNote(r.id, notes[r.id] ?? '');
                      setRetours((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
                    })
                  }
                >
                  Enregistrer la note
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
