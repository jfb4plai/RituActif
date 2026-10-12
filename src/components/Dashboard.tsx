// src/components/Dashboard.tsx
import { useEffect, useState } from 'react';
import { listRoutines } from '../lib/routines';
import { listCommunicationBoards, getOrCreateBoard } from '../lib/communication';
import type { Routine, CommunicationBoard } from '../lib/types';
import { FormField } from './FormField';
import { listEvents, listRetourRoutineIds } from '../lib/events';
import { groupEvents, todayInBrussels, formatEventDate } from '../lib/eventLogic';

interface DashboardProps {
  onCreateNew: () => void;
  onOpenRoutine: (routineId: string) => void;
  onOpenCommunication: (boardId: string) => void;
  onOpenCommunicationDefaults: () => void;
  onCreateEvent: () => void;
  onOpenEvent: (routineId: string) => void;
}

const RENDU_LABELS: Record<Routine['type_rendu'], string> = {
  sequentiel: 'Séquentiel',
  emploi_du_temps: 'Emploi du temps',
  grille: 'Grille (TLA / mémo-consigne)',
  evenement: 'Événement',
};

export function Dashboard({
  onCreateNew,
  onOpenRoutine,
  onOpenCommunication,
  onOpenCommunicationDefaults,
  onCreateEvent,
  onOpenEvent,
}: DashboardProps) {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [boards, setBoards] = useState<CommunicationBoard[]>([]);
  const [events, setEvents] = useState<Routine[]>([]);
  const [retourIds, setRetourIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newBoardCode, setNewBoardCode] = useState('');
  const [creatingBoard, setCreatingBoard] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([listRoutines(), listCommunicationBoards(), listEvents(), listRetourRoutineIds()])
      .then(([routinesData, boardsData, eventsData, retourIdsData]) => {
        setRoutines(routinesData.filter((r) => r.type_rendu !== 'evenement'));
        setBoards(boardsData);
        setEvents(eventsData);
        setRetourIds(retourIdsData);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Erreur de chargement'))
      .finally(() => setLoading(false));
  }, []);

  const handleCreateBoard = async () => {
    if (!newBoardCode.trim()) return;
    setCreateError(null);
    setCreatingBoard(true);
    try {
      const board = await getOrCreateBoard(newBoardCode.trim());
      setBoards((prev) => (prev.some((b) => b.id === board.id) ? prev : [board, ...prev]));
      setNewBoardCode('');
      onOpenCommunication(board.id);
    } catch (e) {
      setCreateError(e instanceof Error ? e.message : 'Erreur lors de la création de la planche');
    } finally {
      setCreatingBoard(false);
    }
  };

  const grouped = groupEvents(events, todayInBrussels());

  const renderEventGroup = (title: string, list: Routine[], showRetourBadge: boolean, hideTitle = false) =>
    list.length === 0 ? null : (
      <div className="mb-3" key={title}>
        {!hideTitle && <h3 className="text-sm font-medium mb-1">{title}</h3>}
        <ul className="flex flex-col gap-2">
          {list.map((e) => (
            <li key={e.id} className="plai-card">
              <button
                type="button"
                onClick={() => onOpenEvent(e.id)}
                style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }}
              >
                <strong>{e.nom}</strong>
                <span className="text-sm text-[var(--text3)] ml-2">
                  {e.date_evenement ? formatEventDate(e.date_evenement) : ''}
                </span>
                {showRetourBadge && (
                  <span className="text-xs ml-2" style={{ color: 'var(--teal-text)' }}>
                    {retourIds.has(e.id) ? 'Retour reçu' : 'Retour à demander'}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="plai-section">
      <nav className="plai-nav">
        <div className="plai-nav-logo">
          <img src="/plai-logo.jpg" alt="PLAI" style={{ height: 32 }} />
          <span className="font-serif text-lg">RituActif</span>
        </div>
      </nav>

      <button className="plai-btn" type="button" onClick={onCreateNew}>
        + Nouvelle planche
      </button>

      {error && <div className="plai-error">{error}</div>}
      {loading && <p>Chargement...</p>}
      {!loading && routines.length === 0 && (
        <div className="plai-empty">Aucune planche pour l'instant. Créez la première.</div>
      )}

      {routines.length > 0 && (
        <ul className="flex flex-col gap-2 mt-4">
          {routines.map((r) => (
            <li key={r.id} className="plai-card">
              <button
                type="button"
                onClick={() => onOpenRoutine(r.id)}
                style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }}
              >
                <strong>{r.nom}</strong>
                <span className="text-sm text-[var(--text3)] ml-2">{RENDU_LABELS[r.type_rendu]}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between mt-8 mb-2">
        <h2 className="font-serif text-lg">Événements</h2>
        <button className="plai-btn" type="button" onClick={onCreateEvent}>
          + Nouvel événement
        </button>
      </div>
      <p className="text-xs text-[var(--text3)] mb-3">
        Un scénario court pour préparer un élève à un événement précis : remplaçant, sortie, exercice d'évacuation.
      </p>
      {!loading && !error && events.length === 0 && <div className="plai-empty">Aucun événement pour l'instant.</div>}
      {renderEventGroup("Aujourd'hui", grouped.aujourdhui, true)}
      {renderEventGroup('À venir', grouped.aVenir, false)}
      {renderEventGroup('Passés', grouped.passes, true)}
      {grouped.archives.length > 0 && (
        <details className="mb-3">
          <summary className="text-sm font-medium mb-1" style={{ cursor: 'pointer' }}>
            Archivés ({grouped.archives.length})
          </summary>
          {renderEventGroup('Archivés', grouped.archives, false, true)}
        </details>
      )}

      <div className="flex items-center justify-between mt-8 mb-2">
        <h2 className="font-serif text-lg">Communication</h2>
        <button
          type="button"
          className="text-sm text-[var(--text3)]"
          onClick={onOpenCommunicationDefaults}
        >
          ⚙ Défaut classe
        </button>
      </div>
      <p className="text-xs text-[var(--text3)] mb-3">
        Une planche par élève, pour qu'il compose lui-même des phrases courtes en pictogrammes.
      </p>

      {!loading && boards.length === 0 && (
        <div className="plai-empty">Aucune planche de communication pour l'instant.</div>
      )}

      {boards.length > 0 && (
        <ul className="flex flex-col gap-2 mb-4">
          {boards.map((b) => (
            <li key={b.id} className="plai-card">
              <button
                type="button"
                onClick={() => onOpenCommunication(b.id)}
                style={{ all: 'unset', cursor: 'pointer', display: 'block', width: '100%' }}
              >
                <strong>{b.rattachement_code_eleve}</strong>
              </button>
            </li>
          ))}
        </ul>
      )}

      {createError && <div className="plai-error">{createError}</div>}
      <form
        className="flex gap-2 items-end"
        onSubmit={(e) => {
          e.preventDefault();
          handleCreateBoard();
        }}
      >
        <FormField
          label="Code élève anonyme"
          help="Jamais de nom réel — un code anonyme suffit à retrouver la planche."
          style={{ marginBottom: 0, flex: 1 }}
        >
          <input
            className="plai-input"
            placeholder="ex: Élève-7"
            value={newBoardCode}
            onChange={(e) => setNewBoardCode(e.target.value)}
          />
        </FormField>
        <button className="plai-btn" type="submit" disabled={!newBoardCode.trim() || creatingBoard}>
          {creatingBoard ? 'Création...' : '+ Nouvelle planche de communication'}
        </button>
      </form>
    </div>
  );
}
