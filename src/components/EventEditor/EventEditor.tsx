import { useEffect, useState } from 'react';
import { createEvent } from '../../lib/events';
import { getRoutineWithSteps } from '../../lib/routines';
import { orderStepsAideLast, validateEventDraft } from '../../lib/eventLogic';
import type { RattachementType, RoutineStep } from '../../lib/types';
import { StepEditor, type DraftStep } from '../RoutineEditor/StepEditor';
import { FormField } from '../FormField';
import { ReserveNotice } from '../EventView/ReserveNotice';
import { ScenarioSplitPanel } from './ScenarioSplitPanel';

interface EventEditorProps {
  /** Si fourni, l'éditeur est pré-rempli avec les étapes de cet événement (date et code élève non copiés). */
  modelId?: string;
  onDone: (routineId: string) => void;
  onCancel: () => void;
}

const emptyStep = (): DraftStep => ({
  libelle: '',
  pictoUrl: '',
  pictoSource: 'arasaac',
  horaire: '',
  afficherTexteOverride: null,
});

const rowToDraft = (row: RoutineStep): DraftStep => ({
  libelle: row.libelle,
  pictoUrl: row.picto_url,
  pictoSource: row.picto_source,
  horaire: '',
  afficherTexteOverride: null,
});

export function EventEditor({ modelId, onDone, onCancel }: EventEditorProps) {
  const [titre, setTitre] = useState('');
  const [date, setDate] = useState('');
  const [rattachementType, setRattachementType] = useState<RattachementType>('classe');
  const [codeEleve, setCodeEleve] = useState('');
  const [steps, setSteps] = useState<DraftStep[]>([]);
  const [aide, setAide] = useState<DraftStep>(emptyStep());
  const [loadingModel, setLoadingModel] = useState(!!modelId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!modelId) return;
    getRoutineWithSteps(modelId)
      .then(({ routine, steps: rows }) => {
        const ordered = orderStepsAideLast(rows);
        setTitre(routine.nom);
        setSteps(ordered.filter((r) => !r.est_aide).map(rowToDraft));
        const aideRow = ordered.find((r) => r.est_aide);
        if (aideRow) setAide(rowToDraft(aideRow));
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Erreur de chargement du modèle'))
      .finally(() => setLoadingModel(false));
  }, [modelId]);

  const addDraftSteps = (libelles: string[]) => {
    setSteps((prev) => [...prev, ...libelles.map((libelle) => ({ ...emptyStep(), libelle }))]);
  };

  const updateStep = (index: number, patch: Partial<DraftStep>) => {
    setSteps((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const removeStep = (index: number) => {
    const step = steps[index];
    const label = step.libelle ? `l'étape "${step.libelle}"` : 'cette étape';
    if (!window.confirm(`Supprimer ${label} ?`)) return;
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    setSteps((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const disabledReason = validateEventDraft({ titre, date, rattachementType, codeEleve, steps, aide });

  const handleCreate = async () => {
    setError(null);
    setSaving(true);
    try {
      const routine = await createEvent({
        titre,
        date,
        rattachementType,
        rattachementCodeEleve: codeEleve.trim(),
        steps: steps.map((s) => ({ libelle: s.libelle, pictoUrl: s.pictoUrl, pictoSource: s.pictoSource })),
        aide: { libelle: aide.libelle, pictoUrl: aide.pictoUrl, pictoSource: aide.pictoSource },
      });
      onDone(routine.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur lors de la création de l'événement");
    } finally {
      setSaving(false);
    }
  };

  if (loadingModel) return <p aria-live="polite">Chargement du modèle...</p>;

  return (
    <div className="plai-section">
      <button type="button" onClick={onCancel} className="text-sm text-[var(--text3)] mb-4">
        ← Retour
      </button>

      {modelId && (
        <p className="text-sm mb-3" role="status">
          Modèle repris : la date et le code élève sont à renseigner de nouveau.
        </p>
      )}

      <div className="plai-card">
        <FormField
          label="Titre de l'événement"
          help="Sert à retrouver l'événement dans votre tableau de bord. L'élève ne le voit pas."
        >
          <input
            className="plai-input"
            placeholder='ex: "Visite de la ferme pédagogique"'
            value={titre}
            onChange={(e) => setTitre(e.target.value)}
          />
        </FormField>

        <FormField
          label="Date de l'événement"
          help="Détermine quand l'événement passe dans « Passés » et quand vous pouvez demander le retour de l'élève."
        >
          <input className="plai-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </FormField>

        <FormField label="Rattachement" help="Pour toute la classe, ou pour un seul élève identifié par un code.">
          <select
            className="plai-input"
            value={rattachementType}
            onChange={(e) => setRattachementType(e.target.value as RattachementType)}
          >
            <option value="classe">Toute la classe</option>
            <option value="eleve">Un élève (code anonyme)</option>
          </select>
        </FormField>
        {rattachementType === 'eleve' && (
          <FormField
            label="Code élève anonyme"
            help="Jamais de nom réel : un code anonyme suffit à retrouver le scénario."
          >
            <input
              className="plai-input"
              placeholder="ex: Élève-7"
              value={codeEleve}
              onChange={(e) => setCodeEleve(e.target.value)}
            />
          </FormField>
        )}

        <div className="mt-3">
          <ReserveNotice />
        </div>
      </div>

      <ScenarioSplitPanel onSentencesReady={addDraftSteps} />

      <div className="plai-card mt-4">
        <h3 className="font-medium mb-2">Étapes ({steps.length})</h3>
        <p className="text-xs text-[var(--text3)] mb-2">
          L'élève verra une étape par écran, dans l'ordre ci-dessous. L'étape d'aide vient toujours après.
        </p>
        <div className="flex flex-col gap-3">
          {steps.map((step, index) => (
            <div key={index} className="flex gap-2 items-start">
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => moveStep(index, -1)}
                  disabled={index === 0}
                  aria-label="Déplacer vers le haut"
                  title="Déplacer vers le haut"
                  style={{ width: 44, height: 44, fontSize: 16, cursor: 'pointer' }}
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => moveStep(index, 1)}
                  disabled={index === steps.length - 1}
                  aria-label="Déplacer vers le bas"
                  title="Déplacer vers le bas"
                  style={{ width: 44, height: 44, fontSize: 16, cursor: 'pointer' }}
                >
                  ↓
                </button>
              </div>
              <StepEditor
                step={step}
                typeRendu="evenement"
                afficherTexteGlobal
                onChange={(patch) => updateStep(index, patch)}
                onRemove={() => removeStep(index)}
                showTextOverride={false}
                libelleLabel={`Phrase de l'étape ${index + 1}`}
                libellePlaceholder='ex: "Monsieur Dubois remplace Madame Leclercq demain."'
                libelleHelp="Une idée par phrase. Écrivez comme vous parleriez à cet élève."
              />
            </div>
          ))}
        </div>
        <button className="plai-btn mt-3" type="button" onClick={() => addDraftSteps([''])}>
          + Ajouter une étape
        </button>
      </div>

      <div className="plai-card mt-4">
        <h3 className="font-medium mb-2">Si j'ai besoin d'aide (dernière étape, obligatoire)</h3>
        <StepEditor
          step={aide}
          typeRendu="evenement"
          afficherTexteGlobal
          onChange={(patch) => setAide((prev) => ({ ...prev, ...patch }))}
          onRemove={() => undefined}
          showTextOverride={false}
          showRemove={false}
          libelleLabel="Aide disponible"
          libellePlaceholder='ex: "Je vais voir Madame Henrard, l&apos;éducatrice, dans le local de pause."'
          libelleHelp="Décrivez une aide réelle de votre classe, sinon l'élève ne pourra pas l'utiliser. Cette étape est toujours affichée en dernier."
        />
      </div>

      {error && (
        <div className="plai-error mt-3" role="alert">
          {error}
        </div>
      )}

      <button className="plai-btn mt-4" type="button" disabled={disabledReason !== null || saving} onClick={handleCreate}>
        {saving ? 'Création...' : "Créer l'événement"}
      </button>
      {disabledReason && !saving && <p className="text-xs text-[var(--text3)] mt-1">{disabledReason}</p>}
    </div>
  );
}
