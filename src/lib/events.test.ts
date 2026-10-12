import { describe, it, expect, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: {} }));

import { createEvent, type CreateEventParams } from './events';

const params: CreateEventParams = {
  titre: 'Visite de la ferme pédagogique',
  date: '2026-10-20',
  rattachementType: 'classe',
  steps: [
    { libelle: 'Nous partons en car à 9 h.', pictoUrl: 'https://x/1.png', pictoSource: 'arasaac' },
    { libelle: 'Nous arrivons à la ferme.', pictoUrl: 'https://x/2.png', pictoSource: 'arasaac' },
  ],
  aide: { libelle: 'Je vais voir Madame Henrard.', pictoUrl: 'https://x/3.png', pictoSource: 'arasaac' },
};

function fakeClient(stepsError: unknown = null) {
  const calls: string[] = [];
  let stepRows: Array<Record<string, unknown>> = [];
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } }, error: null }) },
    from(table: string) {
      return {
        insert(payload: unknown) {
          calls.push(`insert:${table}`);
          if (table === 'ritu_routines') {
            return {
              select: () => ({
                single: async () => ({ data: { id: 'r1', ...(payload as object) }, error: null }),
              }),
            };
          }
          stepRows = payload as Array<Record<string, unknown>>;
          return Promise.resolve({ error: stepsError });
        },
        delete() {
          calls.push(`delete:${table}`);
          return { eq: async () => ({ error: null }) };
        },
      };
    },
  };
  return { client: client as never, calls, getStepRows: () => stepRows };
}

describe('createEvent', () => {
  it('enregistre l\'événement puis toutes les étapes en une seule requête, l\'aide en dernier', async () => {
    const { client, calls, getStepRows } = fakeClient();
    const routine = await createEvent(params, client);

    expect(routine.id).toBe('r1');
    expect(calls).toEqual(['insert:ritu_routines', 'insert:ritu_steps']);

    const rows = getStepRows();
    expect(rows.map((r) => r.libelle)).toEqual([
      'Nous partons en car à 9 h.',
      'Nous arrivons à la ferme.',
      'Je vais voir Madame Henrard.',
    ]);
    expect(rows.map((r) => r.ordre)).toEqual([0, 1, 2]);
    expect(rows.map((r) => r.est_aide)).toEqual([false, false, true]);
    expect(rows.every((r) => r.routine_id === 'r1')).toBe(true);
  });

  it('supprime l\'événement créé si l\'insertion des étapes échoue, puis relance l\'erreur', async () => {
    const stepsError = new Error('insert steps failed');
    const { client, calls } = fakeClient(stepsError);

    await expect(createEvent(params, client)).rejects.toBe(stepsError);
    expect(calls).toEqual(['insert:ritu_routines', 'insert:ritu_steps', 'delete:ritu_routines']);
  });
});
