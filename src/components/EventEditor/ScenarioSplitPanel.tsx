import { useState } from 'react';
import { splitScenario } from '../../lib/scenario';
import { FormField } from '../FormField';

interface ScenarioSplitPanelProps {
  onSentencesReady: (sentences: string[]) => void;
}

export function ScenarioSplitPanel({ onSentencesReady }: ScenarioSplitPanelProps) {
  const [text, setText] = useState('');
  const [candidates, setCandidates] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSplit, setHasSplit] = useState(false);

  const handleSplit = async () => {
    if (!text.trim()) return;
    setError(null);
    setHasSplit(false);
    setLoading(true);
    try {
      setCandidates(await splitScenario(text));
      setHasSplit(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur lors de la découpe');
    } finally {
      setLoading(false);
    }
  };

  const updateCandidate = (index: number, value: string) => {
    setCandidates((prev) => prev.map((c, i) => (i === index ? value : c)));
  };

  const removeCandidate = (index: number) => {
    setCandidates((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAccept = () => {
    onSentencesReady(candidates.filter((c) => c.trim().length > 0));
    setCandidates([]);
    setText('');
    setHasSplit(false);
  };

  return (
    <div className="plai-card mt-4">
      <h3 className="font-medium mb-1">Découper un texte en phrases courtes (optionnel)</h3>
      <FormField
        label="Texte à découper"
        help="Collez votre texte tel que vous le diriez à l'élève. Il sera proposé en phrases courtes, que vous corrigez avant de continuer. L'outil n'ajoute rien à votre texte."
        error={error ?? undefined}
      >
        <textarea
          className="plai-input"
          rows={4}
          placeholder='ex: "Demain, Madame Leclercq sera absente. Monsieur Dubois la remplace pour la journée. La récréation a lieu à la même heure."'
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </FormField>
      <button className="plai-btn mt-2" type="button" onClick={handleSplit} disabled={loading || !text.trim()}>
        {loading ? 'Découpe...' : 'Découper en phrases'}
      </button>

      {hasSplit && !loading && !error && candidates.length === 0 && (
        <p className="text-xs text-[var(--text3)] mt-2" role="status">
          Aucune phrase n'a pu être extraite de ce texte. Essayez de le reformuler.
        </p>
      )}
      {candidates.length > 0 && (
        <div className="mt-3">
          <div
            role="note"
            className="text-xs p-2 rounded border"
            style={{ borderColor: '#e8d5a3', background: '#fdf8ec', color: '#6b5216' }}
          >
            <strong>Aide de mise en forme uniquement.</strong> L'outil ne vérifie pas le contenu : relisez chaque
            phrase, elle doit dire ce qui se passera réellement.
          </div>
          <ul className="flex flex-col gap-2 mt-2">
            {candidates.map((c, index) => (
              <li key={index} className="flex gap-2 items-center">
                <FormField label={`Phrase ${index + 1} sur ${candidates.length}`} style={{ marginBottom: 0, flex: 1 }}>
                  <input className="plai-input" value={c} onChange={(e) => updateCandidate(index, e.target.value)} />
                </FormField>
                <button
                  type="button"
                  onClick={() => removeCandidate(index)}
                  style={{ minWidth: 44, minHeight: 44 }}
                  aria-label={c.trim() ? `Retirer la phrase : ${c}` : 'Retirer cette phrase (vide)'}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <button className="plai-btn mt-2" type="button" onClick={handleAccept}>
            Ajouter ces phrases comme étapes
          </button>
        </div>
      )}
    </div>
  );
}
