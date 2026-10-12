import { describe, it, expect } from 'vitest';
import {
  todayInBrussels,
  eventStatus,
  canRequestRetour,
  isRetourValid,
  orderStepsAideLast,
  groupEvents,
  validateEventDraft,
  formatEventDate,
  type EventDraft,
} from './eventLogic';

describe('todayInBrussels', () => {
  it('renvoie la date de Bruxelles en heure d\'été quand UTC est encore la veille', () => {
    // 22:30 UTC le 12 octobre = 00:30 le 13 octobre à Bruxelles (UTC+2)
    expect(todayInBrussels(new Date('2026-10-12T22:30:00Z'))).toBe('2026-10-13');
  });

  it('renvoie la date de Bruxelles en heure d\'hiver (UTC+1)', () => {
    expect(todayInBrussels(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
  });

  it('ne change pas de jour en milieu de journée', () => {
    expect(todayInBrussels(new Date('2026-10-12T10:00:00Z'))).toBe('2026-10-12');
  });
});

describe('eventStatus', () => {
  const base = { archive_at: null };

  it('est a_venir la veille', () => {
    expect(eventStatus({ ...base, date_evenement: '2026-10-13' }, '2026-10-12')).toBe('a_venir');
  });

  it('est aujourdhui le jour J', () => {
    expect(eventStatus({ ...base, date_evenement: '2026-10-12' }, '2026-10-12')).toBe('aujourdhui');
  });

  it('est passe le lendemain', () => {
    expect(eventStatus({ ...base, date_evenement: '2026-10-11' }, '2026-10-12')).toBe('passe');
  });

  it('est archive dès que archive_at est renseigné, quelle que soit la date', () => {
    expect(
      eventStatus({ date_evenement: '2026-10-20', archive_at: '2026-10-12T10:00:00Z' }, '2026-10-12')
    ).toBe('archive');
  });

  it('lève une erreur explicite si la date manque', () => {
    expect(() => eventStatus({ date_evenement: null, archive_at: null }, '2026-10-12')).toThrow(
      'Événement sans date'
    );
  });
});

describe('canRequestRetour', () => {
  it('autorise le retour le jour J et après, pas avant, pas archivé', () => {
    expect(canRequestRetour('a_venir')).toBe(false);
    expect(canRequestRetour('aujourdhui')).toBe(true);
    expect(canRequestRetour('passe')).toBe(true);
    expect(canRequestRetour('archive')).toBe(false);
  });
});

describe('isRetourValid', () => {
  it('accepte prevu et different seulement', () => {
    expect(isRetourValid('prevu')).toBe(true);
    expect(isRetourValid('different')).toBe(true);
    expect(isRetourValid('autre')).toBe(false);
    expect(isRetourValid(undefined)).toBe(false);
    expect(isRetourValid(null)).toBe(false);
  });
});

describe('orderStepsAideLast', () => {
  it('place l\'étape d\'aide en dernier même si son ordre est le plus petit', () => {
    const steps = [
      { id: 'a', ordre: 0, est_aide: true },
      { id: 'b', ordre: 2, est_aide: false },
      { id: 'c', ordre: 1, est_aide: false },
    ];
    expect(orderStepsAideLast(steps).map((s) => s.id)).toEqual(['c', 'b', 'a']);
  });

  it('ne modifie pas le tableau d\'origine', () => {
    const steps = [
      { id: 'a', ordre: 1, est_aide: false },
      { id: 'b', ordre: 0, est_aide: false },
    ];
    orderStepsAideLast(steps);
    expect(steps.map((s) => s.id)).toEqual(['a', 'b']);
  });

  it('gère une liste sans étape d\'aide', () => {
    expect(orderStepsAideLast([{ id: 'a', ordre: 0, est_aide: false }]).map((s) => s.id)).toEqual(['a']);
  });
});

describe('groupEvents', () => {
  const ev = (id: string, date: string, archive: string | null = null) => ({
    id,
    date_evenement: date,
    archive_at: archive,
  });

  it('range les événements par statut et trie chaque groupe', () => {
    const grouped = groupEvents(
      [
        ev('futur2', '2026-10-30'),
        ev('futur1', '2026-10-20'),
        ev('jour', '2026-10-12'),
        ev('passe-ancien', '2026-09-01'),
        ev('passe-recent', '2026-10-05'),
        ev('arch', '2026-08-01', '2026-08-02T00:00:00Z'),
      ],
      '2026-10-12'
    );
    expect(grouped.aVenir.map((e) => e.id)).toEqual(['futur1', 'futur2']);
    expect(grouped.aujourdhui.map((e) => e.id)).toEqual(['jour']);
    expect(grouped.passes.map((e) => e.id)).toEqual(['passe-recent', 'passe-ancien']);
    expect(grouped.archives.map((e) => e.id)).toEqual(['arch']);
  });
});

describe('validateEventDraft', () => {
  const valid: EventDraft = {
    titre: 'Visite de la ferme pédagogique',
    date: '2026-10-20',
    rattachementType: 'classe',
    codeEleve: '',
    steps: [{ libelle: 'Nous partons en car à 9 h.', pictoUrl: 'https://x/1.png' }],
    aide: { libelle: 'Je vais voir Madame Henrard.', pictoUrl: 'https://x/2.png' },
  };

  it('accepte un brouillon complet', () => {
    expect(validateEventDraft(valid)).toBeNull();
  });

  it('refuse un titre vide', () => {
    expect(validateEventDraft({ ...valid, titre: '  ' })).toMatch(/titre/i);
  });

  it('refuse une date manquante', () => {
    expect(validateEventDraft({ ...valid, date: '' })).toMatch(/date/i);
  });

  it('exige un code élève quand le rattachement est élève', () => {
    expect(validateEventDraft({ ...valid, rattachementType: 'eleve', codeEleve: ' ' })).toMatch(/code/i);
  });

  it('refuse un brouillon sans étape avant l\'aide', () => {
    expect(validateEventDraft({ ...valid, steps: [] })).toMatch(/au moins une étape/i);
  });

  it('désigne l\'étape sans phrase par son numéro', () => {
    const draft = {
      ...valid,
      steps: [...valid.steps, { libelle: ' ', pictoUrl: 'https://x/3.png' }],
    };
    expect(validateEventDraft(draft)).toMatch(/étape 2/);
  });

  it('désigne l\'étape sans pictogramme par son numéro', () => {
    const draft = {
      ...valid,
      steps: [...valid.steps, { libelle: 'Nous mangeons.', pictoUrl: '' }],
    };
    expect(validateEventDraft(draft)).toMatch(/étape 2/);
  });

  it('refuse une aide vide', () => {
    expect(validateEventDraft({ ...valid, aide: { libelle: '', pictoUrl: 'https://x/2.png' } })).toMatch(/aide/i);
  });

  it('refuse une aide sans pictogramme', () => {
    expect(validateEventDraft({ ...valid, aide: { libelle: 'Je vais voir quelqu\'un.', pictoUrl: '' } })).toMatch(
      /pictogramme.*aide/i
    );
  });
});

describe('formatEventDate', () => {
  it('formate une date ISO en français sans décalage de fuseau', () => {
    const out = formatEventDate('2026-10-14');
    expect(out).toContain('14');
    expect(out).toContain('octobre');
    expect(out).toContain('2026');
  });
});
