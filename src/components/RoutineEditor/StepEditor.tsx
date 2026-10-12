import type { RenduType, PictoSource } from '../../lib/types';
import { PictogramPicker } from './PictogramPicker';
import { FormField } from '../FormField';

export interface DraftStep {
  libelle: string;
  pictoUrl: string;
  pictoSource: PictoSource;
  horaire: string;
  afficherTexteOverride: boolean | null;
}

interface StepEditorProps {
  step: DraftStep;
  typeRendu: RenduType;
  afficherTexteGlobal: boolean;
  onChange: (patch: Partial<DraftStep>) => void;
  onRemove: () => void;
  /** Faux pour un événement : le texte est toujours affiché. */
  showTextOverride?: boolean;
  /** Faux pour l'étape d'aide d'un événement : elle ne se supprime pas. */
  showRemove?: boolean;
  /** Libellé du champ de phrase, pour un événement. */
  libelleLabel?: string;
  libellePlaceholder?: string;
  libelleHelp?: string;
}

export function StepEditor({
  step,
  typeRendu,
  afficherTexteGlobal,
  onChange,
  onRemove,
  showTextOverride = true,
  showRemove = true,
  libelleLabel = "Libellé de l'étape",
  libellePlaceholder = 'ex: "se laver les mains"',
  libelleHelp,
}: StepEditorProps) {
  return (
    <div className="flex gap-3 items-start flex-wrap border rounded-lg p-2" style={{ borderColor: 'var(--border)' }}>
      <FormField label={libelleLabel} help={libelleHelp} style={{ minWidth: 0, flex: '1 1 200px', marginBottom: 0 }}>
        <input
          className="plai-input"
          placeholder={libellePlaceholder}
          value={step.libelle}
          onChange={(e) => onChange({ libelle: e.target.value })}
        />
      </FormField>

      <PictogramPicker
        libelle={step.libelle}
        pictoUrl={step.pictoUrl}
        onSelect={(url, source) => onChange({ pictoUrl: url, pictoSource: source })}
      />

      {typeRendu === 'emploi_du_temps' && (
        <FormField label="Heure de cette étape" style={{ marginBottom: 0 }}>
          <input
            className="plai-input"
            type="time"
            value={step.horaire}
            onChange={(e) => onChange({ horaire: e.target.value })}
          />
        </FormField>
      )}

      {showTextOverride && (
        <FormField label="Affichage du texte pour cette étape" style={{ marginBottom: 0 }}>
          <select
            className="plai-input"
            value={step.afficherTexteOverride === null ? 'herite' : step.afficherTexteOverride ? 'oui' : 'non'}
            onChange={(e) => {
              const v = e.target.value;
              onChange({ afficherTexteOverride: v === 'herite' ? null : v === 'oui' });
            }}
          >
            <option value="herite">Texte : suit le réglage global ({afficherTexteGlobal ? 'affiché' : 'masqué'})</option>
            <option value="oui">Texte : toujours affiché (travail lexical ciblé)</option>
            <option value="non">Texte : toujours masqué</option>
          </select>
        </FormField>
      )}

      {showRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={step.libelle ? `Supprimer l'étape : ${step.libelle}` : 'Supprimer cette étape'}
          style={{ width: 36, height: 36, fontSize: 16, cursor: 'pointer' }}
        >
          ✕
        </button>
      )}
    </div>
  );
}
