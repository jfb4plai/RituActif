// src/App.tsx
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import { Auth } from './components/Auth';
import { Dashboard } from './components/Dashboard';
import { RoutineEditor } from './components/RoutineEditor/RoutineEditor';
import { PlancheView } from './components/PlancheView/PlancheView';
import { CommunicationEditor } from './components/CommunicationEditor/CommunicationEditor';
import { CommunicationView } from './components/CommunicationView/CommunicationView';
import { CommunicationDefaults } from './components/CommunicationDefaults';
import { EventEditor } from './components/EventEditor/EventEditor';
import { EventDetail } from './components/EventView/EventDetail';
import { EventView } from './components/EventView/EventView';
import { RetourScreen } from './components/EventView/RetourScreen';

type View =
  | { name: 'dashboard' }
  | { name: 'editor' }
  | { name: 'viewer'; routineId: string }
  | { name: 'communication-editor'; boardId: string }
  | { name: 'communication-viewer'; boardId: string }
  | { name: 'communication-defaults' }
  | { name: 'event-editor'; modelId?: string }
  | { name: 'event-detail'; routineId: string }
  | { name: 'event-student'; routineId: string }
  | { name: 'event-retour'; routineId: string };

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [view, setView] = useState<View>({ name: 'dashboard' });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
      setSession(newSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  if (loading) return <p aria-live="polite">Chargement...</p>;
  if (!session || passwordRecovery) {
    return <Auth passwordRecovery={passwordRecovery} onPasswordUpdated={() => setPasswordRecovery(false)} />;
  }

  if (view.name === 'editor') {
    return (
      <RoutineEditor
        onDone={(routineId) => setView({ name: 'viewer', routineId })}
        onCancel={() => setView({ name: 'dashboard' })}
      />
    );
  }

  if (view.name === 'viewer') {
    return <PlancheView routineId={view.routineId} onBack={() => setView({ name: 'dashboard' })} />;
  }

  if (view.name === 'communication-editor') {
    return (
      <CommunicationEditor
        boardId={view.boardId}
        onOpenViewer={(boardId) => setView({ name: 'communication-viewer', boardId })}
        onBack={() => setView({ name: 'dashboard' })}
      />
    );
  }

  if (view.name === 'communication-viewer') {
    return <CommunicationView boardId={view.boardId} onBack={() => setView({ name: 'dashboard' })} />;
  }

  if (view.name === 'communication-defaults') {
    return <CommunicationDefaults onBack={() => setView({ name: 'dashboard' })} />;
  }

  if (view.name === 'event-editor') {
    return (
      <EventEditor
        modelId={view.modelId}
        onDone={(routineId) => setView({ name: 'event-detail', routineId })}
        onCancel={() => setView({ name: 'dashboard' })}
      />
    );
  }

  if (view.name === 'event-detail') {
    return (
      <EventDetail
        routineId={view.routineId}
        onBack={() => setView({ name: 'dashboard' })}
        onOpenStudent={(routineId) => setView({ name: 'event-student', routineId })}
        onOpenRetour={(routineId) => setView({ name: 'event-retour', routineId })}
        onUseAsModel={(modelId) => setView({ name: 'event-editor', modelId })}
        onDeleted={() => setView({ name: 'dashboard' })}
      />
    );
  }

  if (view.name === 'event-student') {
    return (
      <EventView
        routineId={view.routineId}
        onExit={() => setView({ name: 'event-detail', routineId: view.routineId })}
      />
    );
  }

  if (view.name === 'event-retour') {
    return (
      <RetourScreen
        routineId={view.routineId}
        onExit={() => setView({ name: 'event-detail', routineId: view.routineId })}
      />
    );
  }

  return (
    <Dashboard
      onCreateNew={() => setView({ name: 'editor' })}
      onOpenRoutine={(routineId) => setView({ name: 'viewer', routineId })}
      onOpenCommunication={(boardId) => setView({ name: 'communication-editor', boardId })}
      onOpenCommunicationDefaults={() => setView({ name: 'communication-defaults' })}
      onCreateEvent={() => setView({ name: 'event-editor' })}
      onOpenEvent={(routineId) => setView({ name: 'event-detail', routineId })}
    />
  );
}

export default App;
