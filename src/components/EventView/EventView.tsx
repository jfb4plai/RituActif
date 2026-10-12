import { useEffect, useMemo, useRef, useState } from 'react';
import { getRoutineWithSteps } from '../../lib/routines';
import { orderStepsAideLast } from '../../lib/eventLogic';
import { speak } from '../../lib/tts';
import { createHoldSelectController } from '../../lib/holdToSelect';
import type { HoldConfig } from '../../lib/communicationSettings';
import type { RoutineStep } from '../../lib/types';

/** Sortie réservée à l'adulte : appui de 2 secondes, pas de sortie accidentelle. */
const EXIT_HOLD: HoldConfig = { holdMs: 2000, selectOnRelease: false };

export const STUDENT_FONT = 'Arial, Helvetica, sans-serif';

export function AdultExitButton({ onExit }: { onExit: () => void }) {
  const [pressing, setPressing] = useState(false);
  const exitRef = useRef(onExit);
  exitRef.current = onExit;
  const controller = useMemo(() => createHoldSelectController(EXIT_HOLD, () => exitRef.current()), []);
  useEffect(() => () => controller.dispose(), [controller]);

  const down = () => {
    controller.onPointerDown();
    setPressing(true);
  };
  const up = () => {
    controller.onPointerUp();
    setPressing(false);
  };
  const leave = () => {
    controller.onPointerLeave();
    setPressing(false);
  };
  const isActivationKey = (e: React.KeyboardEvent) => e.key === 'Enter' || e.key === ' ';
  return (
    <button
      type="button"
      onPointerDown={down}
      onPointerUp={up}
      onPointerLeave={leave}
      onPointerCancel={leave}
      // Clavier : maintenir Entrée/Espace 2 secondes, comme au toucher (pas de confirmation immédiate)
      onKeyDown={(e) => {
        if (!isActivationKey(e) || e.repeat) return;
        e.preventDefault();
        down();
      }}
      onKeyUp={(e) => {
        if (isActivationKey(e)) up();
      }}
      onBlur={leave}
      aria-label="Adulte : maintenir appuyé 2 secondes pour quitter"
      style={{
        minWidth: 56,
        minHeight: 56,
        padding: '8px 14px',
        fontSize: 16,
        fontFamily: STUDENT_FONT,
        border: '2px solid var(--border)',
        borderRadius: 12,
        background: pressing ? 'var(--border)' : 'transparent',
        color: 'var(--text2)',
        cursor: 'pointer',
        touchAction: 'manipulation',
        userSelect: 'none',
      }}
    >
      Adulte
    </button>
  );
}

const bigButton = {
  minHeight: 56,
  minWidth: 56,
  padding: '12px 24px',
  fontSize: 24,
  fontFamily: STUDENT_FONT,
  borderRadius: 12,
  cursor: 'pointer',
} as const;

const msgStyle = { fontSize: 24, fontFamily: STUDENT_FONT } as const;

interface EventViewProps {
  routineId: string;
  onExit: () => void;
}

export function EventView({ routineId, onExit }: EventViewProps) {
  const [steps, setSteps] = useState<RoutineStep[]>([]);
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    getRoutineWithSteps(routineId)
      .then(({ steps: rows }) => setSteps(orderStepsAideLast(rows)))
      .catch((e) => setLoadError(e instanceof Error ? e.message : 'Erreur de chargement'))
      .finally(() => setLoading(false));
  }, [routineId]);

  const frame = (content: React.ReactNode) => (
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
      {content}
    </div>
  );

  if (loading) return frame(<p aria-live="polite" style={msgStyle}>Chargement...</p>);
  if (loadError) return frame(<p role="alert" style={msgStyle}>Demande à l'adulte.</p>);
  if (steps.length === 0) return frame(<p aria-live="polite" style={msgStyle}>Ce scénario ne contient aucune étape.</p>);

  if (finished) {
    return frame(
      <div className="flex flex-col items-center justify-center gap-6" style={{ flex: 1 }}>
        <p style={{ fontSize: 28, textAlign: 'center' }}>C'est fini.</p>
        <button
          type="button"
          onClick={() => {
            setIndex(0);
            setFinished(false);
          }}
          style={{ ...bigButton, border: '2px solid var(--teal)', background: 'var(--surface)' }}
        >
          Relire depuis le début
        </button>
      </div>
    );
  }

  const step = steps[index];
  const isLast = index === steps.length - 1;

  return frame(
    <div className="flex flex-col items-center justify-center gap-6" style={{ flex: 1 }} aria-live="polite">
      <div role="img" aria-label={`Étape ${index + 1} sur ${steps.length}`} className="flex gap-2" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
        {steps.map((_, i) => (
          <span
            key={i}
            style={{
              width: 14,
              height: 14,
              borderRadius: '50%',
              background: i === index ? 'var(--teal)' : 'var(--border)',
            }}
          />
        ))}
      </div>

      {step.est_aide && <h2 style={{ fontSize: 24, color: 'var(--text2)' }}>Si j'ai besoin d'aide</h2>}

      <img src={step.picto_url} alt="" style={{ width: 160, height: 160, objectFit: 'contain' }} />

      <p style={{ fontSize: 28, lineHeight: 1.4, textAlign: 'center', maxWidth: '28ch' }}>{step.libelle}</p>

      <div className="flex gap-3 items-center">
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0}
          style={{ ...bigButton, border: '2px solid var(--border)', background: 'var(--surface)' }}
        >
          Précédent
        </button>
        <button
          type="button"
          onClick={() => speak(step.libelle)}
          aria-label={`Écouter : ${step.libelle}`}
          style={{ ...bigButton, border: '2px solid var(--border)', background: 'var(--surface)', fontSize: 24 }}
        >
          🔊
        </button>
        {isLast ? (
          <button
            type="button"
            onClick={() => setFinished(true)}
            style={{ ...bigButton, border: '2px solid var(--teal)', background: 'var(--teal)', color: '#fff' }}
          >
            Terminé
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIndex((i) => Math.min(steps.length - 1, i + 1))}
            style={{ ...bigButton, border: '2px solid var(--teal)', background: 'var(--teal)', color: '#fff' }}
          >
            Suivant
          </button>
        )}
      </div>
    </div>
  );
}
