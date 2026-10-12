import { FunctionsHttpError } from '@supabase/functions-js';
import { supabase } from './supabase';
import { parseScenarioSentences } from './scenarioParser';

/** Découpe un texte de l'enseignant en phrases courtes. Le résultat reste à relire et corriger. */
export async function splitScenario(text: string): Promise<string[]> {
  const { data, error } = await supabase.functions.invoke('decouper-scenario-evenement', {
    body: { text },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null);
      throw new Error(body?.error ?? error.message);
    }
    throw error;
  }
  return parseScenarioSentences(data?.text ?? '');
}
