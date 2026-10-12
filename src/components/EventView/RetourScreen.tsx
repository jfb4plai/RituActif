import { useState } from 'react';
import { addRetour } from '../../lib/events';
import { speak } from '../../lib/tts';
import type { RetourValue } from '../../lib/types';
import { AdultExitButton, STUDENT_FONT } from './EventView';

interface RetourScreenProps {
  routineId: string;
  onExit: () => void;
}

const QUESTION = "C'était comment par rapport au scénario ?";

const CHOICES: Array<{ value: RetourValue; label: string; symbol: string }> = [
  { value: 'prevu', label: 'Comme prévu', symbol: '✔' },
  { value: 'different', label: 'Différent', symbol: '↔' },
];

export function RetourScreen({ routineId, onExit }: RetourScreenProps) {
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choose = async (value: RetourValue) => {
    setError(null);
    setSaving(true);
    try {
      await addRetour(routineId, value);
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Le retour n'a pas pu être enregistré"); // état seulement, jamais affiché à l'élève
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="flex flex-col"
      style={{
        minHeight: '100vh',
        padding: 16,
        background: 'var(--bg)',
        fontFamily: STUDENT_FONT,
        overscrollBehavior: 'none',
      }}
    >
      <div>
        <AdultExitButton onExit={onExit} />
      </div>

      <div className="flex flex-col items-center justify-center gap-6" style={{ flex: 1 }} aria-live="polite">
        {done ? (
          <p style={{ fontSize: 28 }}>Merci.</p>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <p style={{ fontSize: 28, textAlign: 'center', maxWidth: '24ch' }}>{QUESTION}</p>
              <button
                type="button"
                onClick={() => speak(QUESTION)}
                aria-label={`Écouter : ${QUESTION}`}
                style={{ minWidth: 56, minHeight: 56, fontSize: 24, cursor: 'pointer' }}
              >
                🔊
              </button>
            </div>

            <div className="flex gap-4 flex-wrap justify-center">
              {CHOICES.map((c) => (
                <div key={c.value} className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => choose(c.value)}
                    style={{
                      minHeight: 96,
                      minWidth: 180,
                      padding: '16px 24px',
                      fontSize: 24,
                      fontFamily: STUDENT_FONT,
                      border: '3px solid var(--teal)',
                      borderRadius: 16,
                      background: 'var(--surface)',
                      cursor: 'pointer',
                    }}
                  >
                    <span aria-hidden="true" style={{ marginRight: 8 }}>
                      {c.symbol}
                    </span>
                    {c.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => speak(c.label)}
                    aria-label={`Écouter : ${c.label}`}
                    style={{ minWidth: 56, minHeight: 56, fontSize: 24, cursor: 'pointer' }}
                  >
                    🔊
                  </button>
                </div>
              ))}
            </div>
            {error && (
              <div className="plai-error" role="alert" style={{ fontSize: 24, fontFamily: STUDENT_FONT }}>
                Demande à l'adulte.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
