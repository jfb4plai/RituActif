# RituActif, mode « Événement » : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ajouter à RituActif un mode « Événement » : scénario d'anticipation pour un événement ponctuel (phrases courtes + pictogrammes, étape d'aide finale), consultable en mode élève plein écran, avec retour de l'élève et export PDF.

**Architecture:** Extension de `ritu_routines` (nouveau `type_rendu = 'evenement'`, `date_evenement`, `archive_at`), de `ritu_steps` (`est_aide`) et d'une table `ritu_event_retours`. Logique pure isolée dans `src/lib/eventLogic.ts` (testée), accès Supabase dans `src/lib/events.ts`, composants dans `src/components/EventEditor/` et `src/components/EventView/`. Une nouvelle edge function découpe un texte de l'enseignant en phrases courtes.

**Tech Stack:** React 18, Vite 5, TypeScript, Tailwind v3, Supabase (projet « Flashfwb » `otiorljbujqzruulmqrs`), vitest (environnement node, sans jsdom : les composants ne sont pas testables unitairement), Deno pour l'edge function, html2pdf.js.

**Spec:** `docs/superpowers/specs/2026-10-12-mode-evenement-design.md`

## Global Constraints

- Tables Supabase préfixées `ritu_` ; RLS `auth.uid() = user_id` (directement ou via `EXISTS` sur **une autre** table, jamais sur la même table) ; aucune politique `anon`.
- `GRANT` Data API explicites dans la migration (`authenticated` et `service_role`, pas `anon`).
- **Ne jamais appliquer la migration, ni déployer l'edge function, sans l'accord explicite de JF dans le chat** (Task 8).
- Code élève anonyme uniquement, jamais de nom d'élève.
- Mode élève : texte en **Arial**, 24 px minimum ; cibles tactiles 56 px minimum ; aucune minuterie, aucun son automatique, aucune animation.
- Reste de l'interface : police min 16 px, cibles tactiles 44 px minimum, contraste AA, `FormField` pour tout champ (label précis, placeholder concret FWB, aide sous le champ).
- PDF imprimé : Arial 12.
- IA : split 80/20, résultat toujours dans une zone éditable, jamais de « Voici »/préambule, jamais d'enregistrement direct du résultat brut.
- Exemples et vocabulaire FWB (titulaire, éducatrice, remplaçant, récréation, ferme pédagogique), jamais « collège » ou « lycée ».
- Aucune clé dans le frontend ni dans un `console.log`. `ANTHROPIC_API_KEY` reste un secret de l'edge function.
- Branche de travail `feature/mode-evenement` ; `vite build` et `npm test` et `npm run typecheck` doivent passer avant tout `git push` ; branche Vercel = `main`.
- `git add` toujours par chemins explicites (le dépôt contient des fichiers non suivis étrangers : `.claude/`, `PRODUCT.md`, `deno.lock`, `supabase/.temp/`).
- Réserve de preuve affichée côté enseignant (éditeur, détail, PDF), jamais à l'élève : « À relire avec l'élève avant l'événement. L'effet de ce format sur l'anxiété n'est pas démontré par la recherche. Ne remplace pas un accompagnement en place. »

## Review Focus

1. **Phrase qui commence par un chiffre** (« 10 minutes plus tard, la cloche sonne. », « 3 élèves partent avec Monsieur Dubois. ») : `parseFalcSteps` retirerait le chiffre. Le parseur des scénarios doit le conserver. Test dans Task 3.
2. **Passage de minuit** : à 00 h 30 à Bruxelles il est encore la veille en UTC. Un événement du jour J ne doit pas apparaître « à venir » ou « passé » à tort. Test dans Task 1.
3. **Ordre incohérent en base** : une étape d'aide enregistrée avec un `ordre` plus petit que d'autres étapes doit quand même s'afficher en dernier. Test dans Task 1.
4. **Création partielle** : si l'insertion des étapes échoue, aucun événement vide ne doit rester au tableau de bord. Test dans Task 4.
5. **Aide vide ou sans pictogramme** : la création doit être refusée avec une raison lisible. Test dans Task 1.

---

## File Structure

| Fichier | Action | Responsabilité |
|---|---|---|
| `src/lib/types.ts` | modifier | Types `RenduType`, `Routine`, `RoutineStep`, `RetourValue`, `EventRetour` |
| `src/lib/eventLogic.ts` | créer | Logique pure : date de Bruxelles, statut, regroupement, ordre de l'aide, validation, format de date |
| `src/lib/eventLogic.test.ts` | créer | Tests de la logique pure |
| `src/lib/scenarioParser.ts` | créer | Parse la réponse de l'IA en phrases (conserve les chiffres initiaux) |
| `src/lib/scenarioParser.test.ts` | créer | Tests du parseur |
| `src/lib/scenario.ts` | créer | Appel de l'edge function de découpe |
| `src/lib/events.ts` | créer | Accès Supabase : événements, étapes, retours |
| `src/lib/events.test.ts` | créer | Test du retour arrière de `createEvent` |
| `supabase/migrations/20261012000000_add_ritu_evenements.sql` | créer | Migration (écrite, non appliquée avant accord) |
| `supabase/tests/mode-evenement.sql` | créer | Vérifications SQL en transaction annulée |
| `supabase/functions/decouper-scenario-evenement/logic.ts` | créer | Prompt et corps de requête |
| `supabase/functions/decouper-scenario-evenement/logic.test.ts` | créer | Tests Deno |
| `supabase/functions/decouper-scenario-evenement/index.ts` | créer | Handler HTTP |
| `src/components/RoutineEditor/StepEditor.tsx` | modifier | Deux props optionnelles |
| `src/components/EventView/ReserveNotice.tsx` | créer | Bandeau de réserve de preuve |
| `src/components/EventEditor/ScenarioSplitPanel.tsx` | créer | Zone de découpe IA |
| `src/components/EventEditor/EventEditor.tsx` | créer | Éditeur d'événement |
| `src/components/EventView/EventView.tsx` | créer | Mode élève |
| `src/components/EventView/RetourScreen.tsx` | créer | Écran de retour de l'élève |
| `src/components/EventView/EventDetail.tsx` | créer | Vue enseignant d'un événement |
| `src/components/Dashboard.tsx` | modifier | Section « Événements » |
| `src/App.tsx` | modifier | Routage des vues d'événement |

Écart par rapport à la spec §6 : la logique pure est dans `eventLogic.ts` et l'accès Supabase dans `events.ts`, au lieu d'un seul `events.ts`, pour que la logique se teste sans client Supabase.

---

### Task 1: Types et logique pure des événements

**Files:**
- Modify: `src/lib/types.ts`
- Create: `src/lib/eventLogic.ts`
- Test: `src/lib/eventLogic.test.ts`

**Interfaces:**
- Consumes: rien.
- Produces (utilisés par les Tasks 4 à 7) :
  - `type EventStatus = 'a_venir' | 'aujourdhui' | 'passe' | 'archive'`
  - `todayInBrussels(now?: Date): string` (`YYYY-MM-DD`)
  - `eventStatus(event: Pick<Routine,'date_evenement'|'archive_at'>, today: string): EventStatus`
  - `canRequestRetour(status: EventStatus): boolean`
  - `isRetourValid(value: unknown): value is RetourValue`
  - `orderStepsAideLast<T extends Pick<RoutineStep,'ordre'|'est_aide'>>(steps: T[]): T[]`
  - `groupEvents<T extends Pick<Routine,'date_evenement'|'archive_at'>>(events: T[], today: string): GroupedEvents<T>`
  - `validateEventDraft(draft: EventDraft): string | null`
  - `formatEventDate(iso: string): string`
  - types `DraftStepLike`, `EventDraft`, `GroupedEvents<T>`
  - types ajoutés dans `types.ts` : `RetourValue`, `EventRetour`, champs `Routine.date_evenement`, `Routine.archive_at`, `RoutineStep.est_aide`, valeur `'evenement'` de `RenduType`.

- [ ] **Step 1: Modifier les types**

Dans `src/lib/types.ts`, remplacer la première ligne :

```ts
export type RenduType = 'sequentiel' | 'emploi_du_temps' | 'grille';
```

par :

```ts
export type RenduType = 'sequentiel' | 'emploi_du_temps' | 'grille' | 'evenement';
export type RetourValue = 'prevu' | 'different';
```

Dans l'interface `Routine`, après `created_at: string;` ajouter :

```ts
  date_evenement: string | null;
  archive_at: string | null;
```

Dans l'interface `RoutineStep`, après `position_grille: number | null;` ajouter :

```ts
  est_aide: boolean;
```

À la fin du fichier, ajouter :

```ts
export interface EventRetour {
  id: string;
  routine_id: string;
  retour: RetourValue;
  note_enseignant: string | null;
  created_at: string;
}
```

- [ ] **Step 2: Écrire les tests qui échouent**

Créer `src/lib/eventLogic.test.ts` :

```ts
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
```

- [ ] **Step 3: Lancer les tests pour vérifier qu'ils échouent**

Run: `npx vitest run src/lib/eventLogic.test.ts`
Expected: FAIL, le module `./eventLogic` est introuvable.

- [ ] **Step 4: Écrire l'implémentation**

Créer `src/lib/eventLogic.ts` :

```ts
// Logique pure du mode Événement : aucun accès réseau, testable sans Supabase.
import type { Routine, RoutineStep, RetourValue, RattachementType } from './types';

export type EventStatus = 'a_venir' | 'aujourdhui' | 'passe' | 'archive';

const BRUSSELS_DAY = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Brussels',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Date du jour à Bruxelles au format YYYY-MM-DD (en-CA donne ce format). */
export function todayInBrussels(now: Date = new Date()): string {
  return BRUSSELS_DAY.format(now);
}

export function eventStatus(
  event: Pick<Routine, 'date_evenement' | 'archive_at'>,
  today: string
): EventStatus {
  if (event.archive_at) return 'archive';
  if (!event.date_evenement) throw new Error('Événement sans date');
  if (event.date_evenement > today) return 'a_venir';
  if (event.date_evenement === today) return 'aujourdhui';
  return 'passe';
}

export function canRequestRetour(status: EventStatus): boolean {
  return status === 'aujourdhui' || status === 'passe';
}

export function isRetourValid(value: unknown): value is RetourValue {
  return value === 'prevu' || value === 'different';
}

/** Étapes normales par `ordre`, puis l'étape d'aide en dernier, quel que soit son `ordre`. */
export function orderStepsAideLast<T extends Pick<RoutineStep, 'ordre' | 'est_aide'>>(steps: T[]): T[] {
  const normal = steps.filter((s) => !s.est_aide).sort((a, b) => a.ordre - b.ordre);
  const aide = steps.filter((s) => s.est_aide);
  return [...normal, ...aide];
}

export interface GroupedEvents<T> {
  aVenir: T[];
  aujourdhui: T[];
  passes: T[];
  archives: T[];
}

export function groupEvents<T extends Pick<Routine, 'date_evenement' | 'archive_at'>>(
  events: T[],
  today: string
): GroupedEvents<T> {
  const grouped: GroupedEvents<T> = { aVenir: [], aujourdhui: [], passes: [], archives: [] };
  for (const event of events) {
    const status = eventStatus(event, today);
    if (status === 'a_venir') grouped.aVenir.push(event);
    else if (status === 'aujourdhui') grouped.aujourdhui.push(event);
    else if (status === 'passe') grouped.passes.push(event);
    else grouped.archives.push(event);
  }
  const byDateAsc = (a: T, b: T) => (a.date_evenement ?? '').localeCompare(b.date_evenement ?? '');
  grouped.aVenir.sort(byDateAsc);
  grouped.aujourdhui.sort(byDateAsc);
  grouped.passes.sort((a, b) => byDateAsc(b, a));
  grouped.archives.sort((a, b) => byDateAsc(b, a));
  return grouped;
}

export interface DraftStepLike {
  libelle: string;
  pictoUrl: string;
}

export interface EventDraft {
  titre: string;
  date: string;
  rattachementType: RattachementType;
  codeEleve: string;
  steps: DraftStepLike[];
  aide: DraftStepLike;
}

/** Renvoie la première raison qui empêche la création, ou null si le brouillon est complet. */
export function validateEventDraft(draft: EventDraft): string | null {
  if (!draft.titre.trim()) return "Donnez un titre à l'événement pour continuer.";
  if (!draft.date) return "Choisissez la date de l'événement pour continuer.";
  if (draft.rattachementType === 'eleve' && !draft.codeEleve.trim()) {
    return "Saisissez le code élève anonyme pour continuer.";
  }
  if (draft.steps.length === 0) return "Ajoutez au moins une étape avant l'aide pour continuer.";
  const emptyIndex = draft.steps.findIndex((s) => !s.libelle.trim());
  if (emptyIndex !== -1) return `Écrivez la phrase de l'étape ${emptyIndex + 1}.`;
  const missingIndex = draft.steps.findIndex((s) => !s.pictoUrl);
  if (missingIndex !== -1) return `Choisissez un pictogramme pour l'étape ${missingIndex + 1}.`;
  if (!draft.aide.libelle.trim()) return "Décrivez l'aide disponible (« Si j'ai besoin d'aide »).";
  if (!draft.aide.pictoUrl) return "Choisissez un pictogramme pour l'étape d'aide.";
  return null;
}

/** « mercredi 14 octobre 2026 ». Midi local pour éviter tout décalage de fuseau sur une date seule. */
export function formatEventDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('fr-BE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
```

- [ ] **Step 5: Lancer les tests et le typecheck**

Run: `npx vitest run src/lib/eventLogic.test.ts`
Expected: PASS (toutes les assertions).

Run: `npm run typecheck`
Expected: PASS. Si une erreur apparaît parce qu'un fichier existant construit un `Routine` ou un `RoutineStep` sans les nouveaux champs, ajouter les champs manquants (`date_evenement: null, archive_at: null`, `est_aide: false`) dans ce fichier. Seules les constructions littérales sont concernées, les données lues depuis Supabase ne le sont pas.

- [ ] **Step 6: Commit**

```bash
git switch -c feature/mode-evenement
git add src/lib/types.ts src/lib/eventLogic.ts src/lib/eventLogic.test.ts
git commit -m "feat(evenement): types et logique pure des événements"
```

---

### Task 2: Migration SQL et vérifications (écrites, non appliquées)

**Files:**
- Create: `supabase/migrations/20261012000000_add_ritu_evenements.sql`
- Create: `supabase/tests/mode-evenement.sql`

**Interfaces:**
- Consumes: tables `ritu_routines`, `ritu_steps`, fonction `ritu_current_school_year_start()` (migration `20260713000000`).
- Produces: colonnes `ritu_routines.date_evenement`, `ritu_routines.archive_at`, `ritu_steps.est_aide`, table `ritu_event_retours`, fonction `ritu_purge_event_retours()`. Utilisés par les Tasks 4 à 7.

Aucune étape de cette tâche n'exécute le SQL contre la base. L'application est dans la Task 8, après accord de JF.

- [ ] **Step 1: Écrire la migration**

Créer `supabase/migrations/20261012000000_add_ritu_evenements.sql` :

```sql
-- rituactif/supabase/migrations/20261012000000_add_ritu_evenements.sql
-- Mode Événement : scénario d'anticipation d'un événement ponctuel.

-- 1. Nouveau type de rendu. On supprime toute contrainte CHECK qui porte sur type_rendu,
--    quel que soit son nom, sauf celle de la date d'événement (recréée plus bas), puis on
--    recrée la contrainte avec quatre valeurs. Toutes les lignes existantes respectent déjà
--    les trois anciennes valeurs, donc la nouvelle contrainte les accepte.
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.ritu_routines'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%type_rendu%'
      and conname <> 'ritu_routines_evenement_date_check'
  loop
    execute format('alter table public.ritu_routines drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.ritu_routines
  add constraint ritu_routines_type_rendu_check
  check (type_rendu in ('sequentiel', 'emploi_du_temps', 'grille', 'evenement'));

alter table public.ritu_routines add column if not exists date_evenement date;
alter table public.ritu_routines add column if not exists archive_at timestamptz;

alter table public.ritu_routines drop constraint if exists ritu_routines_evenement_date_check;
alter table public.ritu_routines
  add constraint ritu_routines_evenement_date_check
  check (type_rendu <> 'evenement' or date_evenement is not null);

-- 2. Étape d'aide : au plus une par événement.
alter table public.ritu_steps add column if not exists est_aide boolean not null default false;
create unique index if not exists ritu_steps_une_aide_par_routine
  on public.ritu_steps (routine_id) where est_aide;

-- 3. Retours de l'élève.
create table if not exists public.ritu_event_retours (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.ritu_routines(id) on delete cascade,
  retour text not null check (retour in ('prevu', 'different')),
  note_enseignant text,
  created_at timestamptz not null default now()
);

alter table public.ritu_event_retours enable row level security;

create policy "ritu_event_retours_owner_all" on public.ritu_event_retours
  for all
  using (
    exists (
      select 1 from public.ritu_routines r
      where r.id = ritu_event_retours.routine_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.ritu_routines r
      where r.id = ritu_event_retours.routine_id and r.user_id = auth.uid()
    )
  );

-- Grants Data API (obligatoires pour toute nouvelle table). Pas d'accès anon : rien n'est public.
grant select, insert, update, delete on public.ritu_event_retours to authenticated;
grant select, insert, update, delete on public.ritu_event_retours to service_role;

-- 4. Purge au 1er septembre, même mécanisme que ritu_purge_phrases_log.
create or replace function public.ritu_purge_event_retours() returns void
language sql
security definer
set search_path = public
as $$
  delete from public.ritu_event_retours
  where created_at < public.ritu_current_school_year_start();
$$;

revoke all on function public.ritu_purge_event_retours() from public;
revoke all on function public.ritu_purge_event_retours() from anon, authenticated;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'ritu-purge-event-retours-daily') then
    perform cron.unschedule('ritu-purge-event-retours-daily');
  end if;
end $$;

select cron.schedule(
  'ritu-purge-event-retours-daily',
  '15 3 * * *',
  $$select public.ritu_purge_event_retours();$$
);
```

- [ ] **Step 2: Écrire les vérifications SQL**

Créer `supabase/tests/mode-evenement.sql`. Ce fichier s'exécute **après** la migration, dans l'éditeur SQL, et annule tout ce qu'il écrit :

```sql
-- supabase/tests/mode-evenement.sql
-- À exécuter après la migration. Tout est annulé à la fin (rollback).
-- Utilise un utilisateur existant : si la table auth.users est vide, le test s'arrête avec un message.
begin;

do $$
declare
  uid uuid := (select id from auth.users order by created_at limit 1);
  rid uuid;
begin
  if uid is null then
    raise exception 'Aucun utilisateur dans auth.users : impossible de tester';
  end if;

  -- 1. Un événement sans date est refusé.
  begin
    insert into public.ritu_routines (user_id, nom, type_rendu, rattachement_type)
    values (uid, 'test sans date', 'evenement', 'classe');
    raise exception 'ECHEC : événement sans date accepté';
  exception when check_violation then
    raise notice 'OK 1 : événement sans date refusé';
  end;

  -- 2. Un événement avec date est accepté.
  insert into public.ritu_routines (user_id, nom, type_rendu, rattachement_type, date_evenement)
  values (uid, 'test avec date', 'evenement', 'classe', '2026-10-20')
  returning id into rid;
  raise notice 'OK 2 : événement avec date accepté';

  -- 3. Les anciens types restent acceptés sans date.
  insert into public.ritu_routines (user_id, nom, type_rendu, rattachement_type)
  values (uid, 'test séquentiel', 'sequentiel', 'classe');
  raise notice 'OK 3 : type sequentiel toujours accepté';

  -- 4. Un type inconnu est refusé.
  begin
    insert into public.ritu_routines (user_id, nom, type_rendu, rattachement_type)
    values (uid, 'test inconnu', 'inconnu', 'classe');
    raise exception 'ECHEC : type inconnu accepté';
  exception when check_violation then
    raise notice 'OK 4 : type inconnu refusé';
  end;

  -- 5. Une seule étape d'aide par événement.
  insert into public.ritu_steps (routine_id, ordre, libelle, picto_url, picto_source, est_aide)
  values (rid, 0, 'aide 1', 'https://x/1.png', 'arasaac', true);
  begin
    insert into public.ritu_steps (routine_id, ordre, libelle, picto_url, picto_source, est_aide)
    values (rid, 1, 'aide 2', 'https://x/2.png', 'arasaac', true);
    raise exception 'ECHEC : deux étapes d''aide acceptées';
  exception when unique_violation then
    raise notice 'OK 5 : deuxième étape d''aide refusée';
  end;

  -- 6. Les étapes normales ne sont pas limitées.
  insert into public.ritu_steps (routine_id, ordre, libelle, picto_url, picto_source)
  values (rid, 2, 'étape 1', 'https://x/3.png', 'arasaac'),
         (rid, 3, 'étape 2', 'https://x/4.png', 'arasaac');
  raise notice 'OK 6 : plusieurs étapes normales acceptées';

  -- 7. Un retour valide est accepté, un retour inconnu est refusé.
  insert into public.ritu_event_retours (routine_id, retour) values (rid, 'prevu');
  begin
    insert into public.ritu_event_retours (routine_id, retour) values (rid, 'autre');
    raise exception 'ECHEC : retour inconnu accepté';
  exception when check_violation then
    raise notice 'OK 7 : retour inconnu refusé';
  end;

  -- 8. Supprimer l'événement supprime ses étapes et ses retours.
  delete from public.ritu_routines where id = rid;
  if exists (select 1 from public.ritu_steps where routine_id = rid)
     or exists (select 1 from public.ritu_event_retours where routine_id = rid) then
    raise exception 'ECHEC : cascade incomplète';
  end if;
  raise notice 'OK 8 : cascade complète';
end $$;

rollback;
```

- [ ] **Step 3: Relire sans exécuter**

Vérifier visuellement que les deux fichiers n'ont aucun `TODO`, qu'aucune table n'est créée sans préfixe `ritu_`, et que la migration ne contient aucune commande qui supprime des données (`drop table`, `delete` hors fonction de purge, `truncate`).

Run (recherche seulement) : `grep -nE "drop table|truncate|delete from" supabase/migrations/20261012000000_add_ritu_evenements.sql`
Expected: une seule ligne, `delete from public.ritu_event_retours` dans la fonction de purge.

- [ ] **Step 4: Commit**

```bash
git add supabase/migrations/20261012000000_add_ritu_evenements.sql supabase/tests/mode-evenement.sql
git commit -m "feat(evenement): migration et vérifications SQL du mode événement (non appliquées)"
```

---

### Task 3: Parseur de scénarios, edge function et appel client

**Files:**
- Create: `src/lib/scenarioParser.ts`
- Test: `src/lib/scenarioParser.test.ts`
- Create: `src/lib/scenario.ts`
- Create: `supabase/functions/decouper-scenario-evenement/logic.ts`
- Test: `supabase/functions/decouper-scenario-evenement/logic.test.ts`
- Create: `supabase/functions/decouper-scenario-evenement/index.ts`

**Interfaces:**
- Consumes: `supabase` de `src/lib/supabase.ts`.
- Produces :
  - `parseScenarioSentences(text: string): string[]`
  - `splitScenario(text: string): Promise<string[]>` (appelle l'edge function `decouper-scenario-evenement`, qui répond `{ text: string }`)
  - Edge function : `POST { text }` renvoie `{ text }`.

- [ ] **Step 1: Écrire les tests du parseur qui échouent**

Créer `src/lib/scenarioParser.test.ts` :

```ts
import { describe, it, expect } from 'vitest';
import { parseScenarioSentences } from './scenarioParser';

describe('parseScenarioSentences', () => {
  it('sépare par lignes, nettoie les espaces et ignore les lignes vides', () => {
    expect(parseScenarioSentences('Madame Leclercq est absente.\n\n  Monsieur Dubois la remplace. \n')).toEqual([
      'Madame Leclercq est absente.',
      'Monsieur Dubois la remplace.',
    ]);
  });

  it('conserve le chiffre au début d\'une phrase (heure, nombre)', () => {
    expect(parseScenarioSentences('10 minutes plus tard, la cloche sonne.\n3 élèves partent avec Monsieur Dubois.')).toEqual([
      '10 minutes plus tard, la cloche sonne.',
      '3 élèves partent avec Monsieur Dubois.',
    ]);
  });

  it('conserve une heure écrite 10.30 ou 10h30 au début d\'une phrase', () => {
    expect(parseScenarioSentences('10.30 h : nous partons.\n10h30 : retour.')).toEqual([
      '10.30 h : nous partons.',
      '10h30 : retour.',
    ]);
  });

  it('retire la numérotation et les puces ajoutées par le modèle', () => {
    expect(parseScenarioSentences('1. Nous partons en car.\n2) Nous arrivons.\n- Nous mangeons.\n* Nous rentrons.\n• Fin.')).toEqual([
      'Nous partons en car.',
      'Nous arrivons.',
      'Nous mangeons.',
      'Nous rentrons.',
      'Fin.',
    ]);
  });

  it('retire un préambule de modèle seulement en première ligne et seulement s\'il finit par deux-points', () => {
    expect(parseScenarioSentences('Voici les phrases :\nNous partons en car.')).toEqual(['Nous partons en car.']);
    expect(parseScenarioSentences('Bien sûr :\nNous partons en car.')).toEqual(['Nous partons en car.']);
  });

  it('conserve une vraie phrase qui commence par Voici', () => {
    expect(parseScenarioSentences('Voici la salle de pause.\nElle est au premier étage.')).toEqual([
      'Voici la salle de pause.',
      'Elle est au premier étage.',
    ]);
  });

  it('renvoie une liste vide pour un texte vide', () => {
    expect(parseScenarioSentences('')).toEqual([]);
    expect(parseScenarioSentences('  \n \n')).toEqual([]);
  });
});
```

- [ ] **Step 2: Lancer les tests pour vérifier qu'ils échouent**

Run: `npx vitest run src/lib/scenarioParser.test.ts`
Expected: FAIL, module introuvable.

- [ ] **Step 3: Écrire le parseur**

Créer `src/lib/scenarioParser.ts` :

```ts
// Contrairement à parseFalcSteps, ce parseur ne retire PAS les chiffres initiaux :
// une phrase de scénario peut commencer par une heure ou un nombre.
const LIST_MARKER = /^\s*(?:[-*•]\s+|\d+[.)]\s+)/;
const PREAMBLE = /^(voici|en voici|bien sûr|bien sur|d'accord|certainement|je te propose|je vous propose)\b/i;

export function parseScenarioSentences(text: string): string[] {
  const lines = text
    .split('\n')
    .map((line) => line.replace(LIST_MARKER, '').trim())
    .filter((line) => line.length > 0);

  // Un préambule n'est retiré qu'en première ligne et s'il se termine par « : ».
  if (lines.length > 0 && PREAMBLE.test(lines[0]) && lines[0].endsWith(':')) {
    return lines.slice(1);
  }
  return lines;
}
```

- [ ] **Step 4: Lancer les tests**

Run: `npx vitest run src/lib/scenarioParser.test.ts`
Expected: PASS.

- [ ] **Step 5: Écrire le client de l'edge function**

Créer `src/lib/scenario.ts` :

```ts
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
```

- [ ] **Step 6: Écrire les tests Deno de l'edge function**

Créer `supabase/functions/decouper-scenario-evenement/logic.test.ts` :

```ts
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { SYSTEM_PROMPT, buildAnthropicRequestBody, extractText } from "./logic.ts";

Deno.test("buildAnthropicRequestBody envoie le texte de l'enseignant tel quel", () => {
  const body = buildAnthropicRequestBody("Demain, Madame Leclercq sera absente.");
  assertEquals(body.messages, [{ role: "user", content: "Demain, Madame Leclercq sera absente." }]);
  assertEquals(body.system, SYSTEM_PROMPT);
});

Deno.test("le prompt interdit d'ajouter du contenu et toute phrase de réassurance", () => {
  assert(SYSTEM_PROMPT.includes("Ne rien ajouter"));
  assert(SYSTEM_PROMPT.includes("réassurance"));
});

Deno.test("le prompt ne contient pas la règle d'action de simplify-consigne-falc", () => {
  assert(!SYSTEM_PROMPT.includes("maximum 6 mots"));
  assert(!SYSTEM_PROMPT.includes("verbe d'action"));
});

Deno.test("extractText lit le premier bloc de contenu", () => {
  assertEquals(extractText({ content: [{ text: "Phrase 1.\nPhrase 2." }] }), "Phrase 1.\nPhrase 2.");
});

Deno.test("extractText renvoie une chaîne vide si le contenu manque", () => {
  assertEquals(extractText({}), "");
  assertEquals(extractText({ content: [] }), "");
});
```

- [ ] **Step 7: Lancer les tests Deno pour vérifier qu'ils échouent**

Run: `deno test supabase/functions/decouper-scenario-evenement/logic.test.ts`
Expected: FAIL, module `./logic.ts` introuvable.

- [ ] **Step 8: Écrire la logique de l'edge function**

Créer `supabase/functions/decouper-scenario-evenement/logic.ts` :

```ts
export const SYSTEM_PROMPT = `Tu découpes un texte écrit par un enseignant en phrases courtes, pour préparer un élève à un événement de classe. L'enseignant relira et corrigera chaque phrase.

RÈGLES OBLIGATOIRES :
1. Une phrase par ligne, sans numérotation ni puce, une seule idée par phrase.
2. Phrases courtes, vocabulaire courant. Les noms de personnes, les lieux et les heures du texte sont conservés tels quels.
3. L'ordre du texte d'origine est conservé.
4. Ne rien ajouter : aucune information, aucune étape, aucun lieu, aucune consigne absents du texte d'origine.
5. Aucune phrase de réassurance ou de promesse (par exemple « tout va bien se passer », « tu n'auras pas peur »). Ne décris jamais ce que l'élève ressent ou pense.
6. Retourne UNIQUEMENT les phrases, une par ligne. Jamais de « Voici », de « Bien sûr », de préambule, de titre ni de conclusion.`;

export function buildAnthropicRequestBody(text: string) {
  return {
    model: "claude-sonnet-5",
    // 800 tokens suffisent pour une quarantaine de phrases courtes. À ajuster après les essais sur textes réels.
    max_tokens: 800,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: text }],
  };
}

// deno-lint-ignore no-explicit-any
export function extractText(anthropicResponseJson: any): string {
  return anthropicResponseJson?.content?.[0]?.text ?? "";
}
```

- [ ] **Step 9: Écrire le handler**

Créer `supabase/functions/decouper-scenario-evenement/index.ts` :

```ts
// rituactif/supabase/functions/decouper-scenario-evenement/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { buildAnthropicRequestBody, extractText } from "./logic.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

interface SplitRequest {
  text: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { text }: SplitRequest = await req.json();

    if (!text || !text.trim()) {
      return new Response(JSON.stringify({ error: "Texte manquant" }), { status: 400, headers: jsonHeaders });
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Clé API manquante côté serveur" }), {
        status: 500,
        headers: jsonHeaders,
      });
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(buildAnthropicRequestBody(text)),
    });

    if (!response.ok) {
      const err = await response.json();
      if (response.status === 529 || err.error?.type === "overloaded_error") {
        return new Response(JSON.stringify({ error: "API surchargée, réessayez dans quelques secondes." }), {
          status: 503,
          headers: jsonHeaders,
        });
      }
      return new Response(JSON.stringify({ error: err.error?.message ?? "Erreur API Anthropic" }), {
        status: 500,
        headers: jsonHeaders,
      });
    }

    const data = await response.json();
    return new Response(JSON.stringify({ text: extractText(data) }), { headers: jsonHeaders });
  } catch (error) {
    console.error("Error splitting scenario:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: jsonHeaders });
  }
});
```

- [ ] **Step 10: Lancer tous les tests**

Run: `deno test supabase/functions/decouper-scenario-evenement/logic.test.ts`
Expected: PASS (5 tests).

Run: `npx vitest run && npm run typecheck`
Expected: PASS.

- [ ] **Step 11: Commit**

```bash
git add src/lib/scenarioParser.ts src/lib/scenarioParser.test.ts src/lib/scenario.ts supabase/functions/decouper-scenario-evenement/
git commit -m "feat(evenement): découpe d'un texte en phrases (edge function et parseur)"
```

---

### Task 4: Accès Supabase aux événements et retours

**Files:**
- Create: `src/lib/events.ts`
- Test: `src/lib/events.test.ts`

**Interfaces:**
- Consumes : `supabase` (`./supabase`), `getRoutineWithSteps(routineId): Promise<{ routine: Routine; steps: RoutineStep[] }>` (`./routines`), types de `./types`.
- Produces :
  - `interface EventStepInput { libelle: string; pictoUrl: string; pictoSource: PictoSource }`
  - `interface CreateEventParams { titre: string; date: string; rattachementType: RattachementType; rattachementCodeEleve?: string; steps: EventStepInput[]; aide: EventStepInput }`
  - `createEvent(params: CreateEventParams, client?: typeof supabase): Promise<Routine>`
  - `listEvents(): Promise<Routine[]>`
  - `updateEventDate(routineId: string, date: string): Promise<Routine>`
  - `setEventArchived(routineId: string, archived: boolean): Promise<Routine>`
  - `deleteEvent(routineId: string): Promise<void>`
  - `addRetour(routineId: string, retour: RetourValue): Promise<EventRetour>`
  - `listRetours(routineId: string): Promise<EventRetour[]>`
  - `updateRetourNote(retourId: string, note: string): Promise<EventRetour>`
  - `listRetourRoutineIds(): Promise<Set<string>>`

- [ ] **Step 1: Écrire le test qui échoue**

Créer `src/lib/events.test.ts`. Le test remplace le module `./supabase` par un objet vide pour ne pas dépendre des variables d'environnement, et passe un faux client à `createEvent` :

```ts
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
```

- [ ] **Step 2: Lancer le test pour vérifier qu'il échoue**

Run: `npx vitest run src/lib/events.test.ts`
Expected: FAIL, module `./events` introuvable.

- [ ] **Step 3: Écrire l'implémentation**

Créer `src/lib/events.ts` :

```ts
// Accès Supabase du mode Événement. La logique pure est dans eventLogic.ts.
import { supabase } from './supabase';
import type { EventRetour, PictoSource, RattachementType, RetourValue, Routine } from './types';

type Client = typeof supabase;

export interface EventStepInput {
  libelle: string;
  pictoUrl: string;
  pictoSource: PictoSource;
}

export interface CreateEventParams {
  titre: string;
  date: string;
  rattachementType: RattachementType;
  rattachementCodeEleve?: string;
  steps: EventStepInput[];
  aide: EventStepInput;
}

/** Crée l'événement puis ses étapes (aide en dernier). Si les étapes échouent, l'événement est supprimé. */
export async function createEvent(params: CreateEventParams, client: Client = supabase): Promise<Routine> {
  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) throw new Error('Utilisateur non authentifié');

  const { data: routine, error: routineError } = await client
    .from('ritu_routines')
    .insert({
      user_id: userData.user.id,
      nom: params.titre.trim(),
      type_rendu: 'evenement',
      rattachement_type: params.rattachementType,
      rattachement_code_eleve: params.rattachementType === 'eleve' ? params.rattachementCodeEleve ?? null : null,
      config_grille: null,
      afficher_texte_global: true,
      date_evenement: params.date,
    })
    .select()
    .single();
  if (routineError) throw routineError;

  const all = [...params.steps, params.aide];
  const rows = all.map((step, index) => ({
    routine_id: routine.id,
    ordre: index,
    libelle: step.libelle.trim(),
    picto_url: step.pictoUrl,
    picto_source: step.pictoSource,
    est_aide: index === all.length - 1,
  }));

  const { error: stepsError } = await client.from('ritu_steps').insert(rows);
  if (stepsError) {
    await client.from('ritu_routines').delete().eq('id', routine.id);
    throw stepsError;
  }
  return routine as Routine;
}

export async function listEvents(): Promise<Routine[]> {
  const { data, error } = await supabase
    .from('ritu_routines')
    .select('*')
    .eq('type_rendu', 'evenement')
    .order('date_evenement', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Routine[];
}

export async function updateEventDate(routineId: string, date: string): Promise<Routine> {
  const { data, error } = await supabase
    .from('ritu_routines')
    .update({ date_evenement: date })
    .eq('id', routineId)
    .select()
    .single();
  if (error) throw error;
  return data as Routine;
}

export async function setEventArchived(routineId: string, archived: boolean): Promise<Routine> {
  const { data, error } = await supabase
    .from('ritu_routines')
    .update({ archive_at: archived ? new Date().toISOString() : null })
    .eq('id', routineId)
    .select()
    .single();
  if (error) throw error;
  return data as Routine;
}

export async function deleteEvent(routineId: string): Promise<void> {
  const { error } = await supabase.from('ritu_routines').delete().eq('id', routineId);
  if (error) throw error;
}

export async function addRetour(routineId: string, retour: RetourValue): Promise<EventRetour> {
  const { data, error } = await supabase
    .from('ritu_event_retours')
    .insert({ routine_id: routineId, retour })
    .select()
    .single();
  if (error) throw error;
  return data as EventRetour;
}

export async function listRetours(routineId: string): Promise<EventRetour[]> {
  const { data, error } = await supabase
    .from('ritu_event_retours')
    .select('*')
    .eq('routine_id', routineId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as EventRetour[];
}

export async function updateRetourNote(retourId: string, note: string): Promise<EventRetour> {
  const { data, error } = await supabase
    .from('ritu_event_retours')
    .update({ note_enseignant: note.trim() === '' ? null : note })
    .eq('id', retourId)
    .select()
    .single();
  if (error) throw error;
  return data as EventRetour;
}

/** Identifiants des événements qui ont au moins un retour (pour le badge du tableau de bord). */
export async function listRetourRoutineIds(): Promise<Set<string>> {
  const { data, error } = await supabase.from('ritu_event_retours').select('routine_id');
  if (error) throw error;
  return new Set((data ?? []).map((row: { routine_id: string }) => row.routine_id));
}
```

- [ ] **Step 4: Lancer les tests et le typecheck**

Run: `npx vitest run src/lib/events.test.ts`
Expected: PASS (2 tests).

Run: `npm run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/events.ts src/lib/events.test.ts
git commit -m "feat(evenement): accès Supabase aux événements et retours"
```

---

### Task 5: Éditeur d'événement

**Files:**
- Modify: `src/components/RoutineEditor/StepEditor.tsx`
- Create: `src/components/EventView/ReserveNotice.tsx`
- Create: `src/components/EventEditor/ScenarioSplitPanel.tsx`
- Create: `src/components/EventEditor/EventEditor.tsx`

**Interfaces:**
- Consumes : `DraftStep`, `StepEditor` (`../RoutineEditor/StepEditor`) ; `FormField` ; `splitScenario` (Task 3) ; `createEvent`, `CreateEventParams` (Task 4) ; `validateEventDraft`, `orderStepsAideLast` (Task 1) ; `getRoutineWithSteps` (`../../lib/routines`).
- Produces :
  - `<ReserveNotice />` (aucune prop)
  - `<ScenarioSplitPanel onSentencesReady={(sentences: string[]) => void} />`
  - `<EventEditor modelId?: string, onDone={(routineId: string) => void}, onCancel={() => void} />`
  - `StepEditor` accepte `showTextOverride?: boolean` et `showRemove?: boolean`, tous deux `true` par défaut.

Les composants ne sont pas testables unitairement (vitest sans jsdom) : la vérification est le typecheck, le build et le smoke test de la Task 8.

- [ ] **Step 1: Ajouter deux props à `StepEditor`**

Dans `src/components/RoutineEditor/StepEditor.tsx`, remplacer l'interface et la signature :

```tsx
interface StepEditorProps {
  step: DraftStep;
  typeRendu: RenduType;
  afficherTexteGlobal: boolean;
  onChange: (patch: Partial<DraftStep>) => void;
  onRemove: () => void;
}

export function StepEditor({ step, typeRendu, afficherTexteGlobal, onChange, onRemove }: StepEditorProps) {
```

par :

```tsx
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
```

Remplacer le premier `FormField` (celui du libellé) :

```tsx
      <FormField label="Libellé de l'étape" style={{ minWidth: 0, flex: '1 1 200px', marginBottom: 0 }}>
        <input
          className="plai-input"
          placeholder='ex: "se laver les mains"'
          value={step.libelle}
          onChange={(e) => onChange({ libelle: e.target.value })}
        />
      </FormField>
```

par :

```tsx
      <FormField label={libelleLabel} help={libelleHelp} style={{ minWidth: 0, flex: '1 1 200px', marginBottom: 0 }}>
        <input
          className="plai-input"
          placeholder={libellePlaceholder}
          value={step.libelle}
          onChange={(e) => onChange({ libelle: e.target.value })}
        />
      </FormField>
```

Envelopper le `FormField` « Affichage du texte pour cette étape » :

```tsx
      {showTextOverride && (
        <FormField label="Affichage du texte pour cette étape" style={{ marginBottom: 0 }}>
          ...contenu inchangé...
        </FormField>
      )}
```

Envelopper le bouton de suppression :

```tsx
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
```

Les deux `FormField` et le bouton gardent exactement leur contenu actuel, seule l'enveloppe conditionnelle est ajoutée.

- [ ] **Step 2: Créer le bandeau de réserve**

Créer `src/components/EventView/ReserveNotice.tsx` :

```tsx
export function ReserveNotice() {
  return (
    <div
      role="note"
      className="text-xs p-2 rounded border"
      style={{ borderColor: '#e8d5a3', background: '#fdf8ec', color: '#6b5216' }}
    >
      <strong>À relire avec l'élève avant l'événement.</strong> L'effet de ce format sur l'anxiété n'est pas
      démontré par la recherche. Ne remplace pas un accompagnement en place.
    </div>
  );
}
```

- [ ] **Step 3: Créer la zone de découpe**

Créer `src/components/EventEditor/ScenarioSplitPanel.tsx` :

```tsx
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
```

- [ ] **Step 4: Créer l'éditeur**

Créer `src/components/EventEditor/EventEditor.tsx` :

```tsx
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
```

- [ ] **Step 5: Vérifier le typecheck**

Run: `npm run typecheck`
Expected: PASS. Si `afficherTexteGlobal` seul en prop booléenne est refusé par la configuration, écrire `afficherTexteGlobal={true}`.

- [ ] **Step 6: Commit**

```bash
git add src/components/RoutineEditor/StepEditor.tsx src/components/EventView/ReserveNotice.tsx src/components/EventEditor/
git commit -m "feat(evenement): éditeur d'événement avec découpe en phrases et étape d'aide"
```

---

### Task 6: Mode élève et écran de retour

**Files:**
- Create: `src/components/EventView/EventView.tsx`
- Create: `src/components/EventView/RetourScreen.tsx`

**Interfaces:**
- Consumes : `getRoutineWithSteps` (`../../lib/routines`), `orderStepsAideLast` (Task 1), `addRetour` (Task 4), `speak` (`../../lib/tts`), `useHoldToSelect` (`../../hooks/useHoldToSelect`), `HoldConfig` (`../../lib/communicationSettings`).
- Produces :
  - `<EventView routineId={string} onExit={() => void} />`
  - `<RetourScreen routineId={string} onExit={() => void} />`
  - `<AdultExitButton onExit={() => void} />` exporté depuis `EventView.tsx`, réutilisé par `RetourScreen`.

Rappel : `useHoldToSelect` confirme aussitôt sur Entrée ou Espace (accessibilité clavier). Sur tablette cela n'a pas d'effet pratique ; c'est le comportement existant du hook et il est conservé.

- [ ] **Step 1: Créer le mode élève**

Créer `src/components/EventView/EventView.tsx` :

```tsx
import { useEffect, useState } from 'react';
import { getRoutineWithSteps } from '../../lib/routines';
import { orderStepsAideLast } from '../../lib/eventLogic';
import { speak } from '../../lib/tts';
import { useHoldToSelect } from '../../hooks/useHoldToSelect';
import type { HoldConfig } from '../../lib/communicationSettings';
import type { RoutineStep } from '../../lib/types';

/** Sortie réservée à l'adulte : appui de 2 secondes, pas de sortie accidentelle. */
const EXIT_HOLD: HoldConfig = { holdMs: 2000, selectOnRelease: false };

export const STUDENT_FONT = 'Arial, Helvetica, sans-serif';

export function AdultExitButton({ onExit }: { onExit: () => void }) {
  const { pressing, onPointerDown, onPointerUp, onPointerLeave, onPointerCancel, onKeyDown } = useHoldToSelect(
    EXIT_HOLD,
    onExit
  );
  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerLeave}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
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
  fontSize: 20,
  fontFamily: STUDENT_FONT,
  borderRadius: 12,
  cursor: 'pointer',
} as const;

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
      style={{ minHeight: '100vh', padding: 16, background: 'var(--bg)', fontFamily: STUDENT_FONT }}
    >
      <div>
        <AdultExitButton onExit={onExit} />
      </div>
      {content}
    </div>
  );

  if (loading) return frame(<p aria-live="polite">Chargement...</p>);
  if (loadError) return frame(<p role="alert">{loadError}</p>);
  if (steps.length === 0) return frame(<p aria-live="polite">Ce scénario ne contient aucune étape.</p>);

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
      <div role="img" aria-label={`Étape ${index + 1} sur ${steps.length}`} className="flex gap-2">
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

      {step.est_aide && <h2 style={{ fontSize: 22, color: 'var(--text2)' }}>Si j'ai besoin d'aide</h2>}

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
```

- [ ] **Step 2: Créer l'écran de retour**

Créer `src/components/EventView/RetourScreen.tsx` :

```tsx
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
      setError(e instanceof Error ? e.message : "Le retour n'a pas pu être enregistré");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="flex flex-col"
      style={{ minHeight: '100vh', padding: 16, background: 'var(--bg)', fontFamily: STUDENT_FONT }}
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
              <div className="plai-error" role="alert">
                {error}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Vérifier le typecheck**

Run: `npm run typecheck`
Expected: PASS. Si `React.ReactNode` n'est pas résolu dans `EventView.tsx`, ajouter `import type { ReactNode } from 'react';` et remplacer `React.ReactNode` par `ReactNode`.

- [ ] **Step 4: Commit**

```bash
git add src/components/EventView/EventView.tsx src/components/EventView/RetourScreen.tsx
git commit -m "feat(evenement): mode élève plein écran et écran de retour"
```

---

### Task 7: Vue enseignante, tableau de bord et routage

**Files:**
- Create: `src/components/EventView/EventDetail.tsx`
- Modify: `src/components/Dashboard.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Consumes : `getRoutineWithSteps`, `listRetours`, `updateEventDate`, `setEventArchived`, `deleteEvent`, `updateRetourNote`, `listEvents`, `listRetourRoutineIds` (Task 4) ; `eventStatus`, `canRequestRetour`, `orderStepsAideLast`, `groupEvents`, `todayInBrussels`, `formatEventDate` (Task 1) ; `ExportButton` (`../PlancheView/ExportButton`) ; `ReserveNotice` (Task 5) ; `EventEditor`, `EventView`, `RetourScreen` (Tasks 5 et 6).
- Produces :
  - `<EventDetail routineId onBack onOpenStudent onOpenRetour onUseAsModel onDeleted />`
  - `Dashboard` reçoit `onCreateEvent: () => void` et `onOpenEvent: (routineId: string) => void`.

- [ ] **Step 1: Créer la vue enseignante**

Créer `src/components/EventView/EventDetail.tsx` :

```tsx
import { useEffect, useState } from 'react';
import { getRoutineWithSteps } from '../../lib/routines';
import { deleteEvent, listRetours, setEventArchived, updateEventDate, updateRetourNote } from '../../lib/events';
import {
  canRequestRetour,
  eventStatus,
  formatEventDate,
  orderStepsAideLast,
  todayInBrussels,
  type EventStatus,
} from '../../lib/eventLogic';
import type { EventRetour, Routine, RoutineStep } from '../../lib/types';
import { ExportButton } from '../PlancheView/ExportButton';
import { FormField } from '../FormField';
import { ReserveNotice } from './ReserveNotice';

interface EventDetailProps {
  routineId: string;
  onBack: () => void;
  onOpenStudent: (routineId: string) => void;
  onOpenRetour: (routineId: string) => void;
  onUseAsModel: (routineId: string) => void;
  onDeleted: () => void;
}

const STATUS_LABELS: Record<EventStatus, string> = {
  a_venir: 'À venir',
  aujourdhui: "Aujourd'hui",
  passe: 'Passé',
  archive: 'Archivé',
};

const RETOUR_LABELS = { prevu: 'Comme prévu', different: 'Différent' } as const;

export function EventDetail({
  routineId,
  onBack,
  onOpenStudent,
  onOpenRetour,
  onUseAsModel,
  onDeleted,
}: EventDetailProps) {
  const [routine, setRoutine] = useState<Routine | null>(null);
  const [steps, setSteps] = useState<RoutineStep[]>([]);
  const [retours, setRetours] = useState<EventRetour[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [newDate, setNewDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([getRoutineWithSteps(routineId), listRetours(routineId)])
      .then(([{ routine: r, steps: rows }, retourRows]) => {
        setRoutine(r);
        setSteps(orderStepsAideLast(rows));
        setRetours(retourRows);
        setNotes(Object.fromEntries(retourRows.map((x) => [x.id, x.note_enseignant ?? ''])));
        setNewDate(r.date_evenement ?? '');
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : 'Erreur de chargement'))
      .finally(() => setLoading(false));
  }, [routineId]);

  const backButton = (
    <button type="button" onClick={onBack} className="text-sm text-[var(--text3)] mb-4">
      ← Retour
    </button>
  );

  const run = async (action: () => Promise<void>) => {
    setActionError(null);
    try {
      await action();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "L'action a échoué");
    }
  };

  if (loading) return <p aria-live="polite">Chargement...</p>;
  if (loadError) {
    return (
      <div className="plai-section">
        {backButton}
        <p role="alert">{loadError}</p>
      </div>
    );
  }
  if (!routine || routine.type_rendu !== 'evenement') {
    return (
      <div className="plai-section">
        {backButton}
        <p aria-live="polite">Événement introuvable.</p>
      </div>
    );
  }

  const status = eventStatus(routine, todayInBrussels());
  const retourAllowed = canRequestRetour(status);

  return (
    <div className="plai-section">
      {backButton}

      <div id="event-export-root" className="plai-card" style={{ fontFamily: 'Arial, Helvetica, sans-serif', fontSize: '12pt' }}>
        <h1 className="font-serif text-xl mb-1">{routine.nom}</h1>
        <p className="mb-3">
          {routine.date_evenement ? formatEventDate(routine.date_evenement) : ''}
          {routine.rattachement_code_eleve ? ` · ${routine.rattachement_code_eleve}` : ''}
        </p>
        <ol className="flex flex-col gap-3" style={{ listStyle: 'none', padding: 0 }}>
          {steps.map((step) => (
            <li key={step.id} className="flex items-center gap-3">
              <img src={step.picto_url} alt="" style={{ width: 56, height: 56, objectFit: 'contain' }} />
              <span>
                {step.est_aide && <strong>Si j'ai besoin d'aide : </strong>}
                {step.libelle}
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-4">
          <ReserveNotice />
        </div>
        <footer className="mt-4 flex items-center gap-2">
          <img src="/plai-logo.jpg" alt="PLAI" style={{ height: 24 }} />
        </footer>
      </div>

      <div className="plai-card mt-4">
        <p className="mb-3">
          <strong>Statut :</strong> {STATUS_LABELS[status]}
        </p>

        <div className="flex gap-2 flex-wrap">
          <button className="plai-btn" type="button" onClick={() => onOpenStudent(routine.id)}>
            Ouvrir le mode élève
          </button>
          <button
            className="plai-btn"
            type="button"
            disabled={!retourAllowed}
            onClick={() => onOpenRetour(routine.id)}
          >
            Demander le retour de l'élève
          </button>
          <button className="plai-btn" type="button" onClick={() => onUseAsModel(routine.id)}>
            Reprendre comme modèle
          </button>
        </div>
        {!retourAllowed && (
          <p className="text-xs text-[var(--text3)] mt-1">
            {status === 'a_venir'
              ? "Le retour se demande à partir du jour de l'événement."
              : "Un événement archivé n'accepte plus de nouveau retour. Désarchivez-le pour en demander un."}
          </p>
        )}

        <div className="mt-4 flex gap-2 items-end flex-wrap">
          <FormField
            label="Modifier la date"
            help="Utile si l'événement est déplacé. Les étapes ne changent pas."
            style={{ marginBottom: 0 }}
          >
            <input className="plai-input" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
          </FormField>
          <button
            className="plai-btn"
            type="button"
            disabled={!newDate || newDate === routine.date_evenement}
            onClick={() => run(async () => setRoutine(await updateEventDate(routine.id, newDate)))}
          >
            Enregistrer la date
          </button>
        </div>

        <div className="mt-4 flex gap-2 flex-wrap">
          <button
            className="plai-btn"
            type="button"
            onClick={() => run(async () => setRoutine(await setEventArchived(routine.id, !routine.archive_at)))}
          >
            {routine.archive_at ? 'Désarchiver' : 'Archiver'}
          </button>
          <button
            type="button"
            className="text-sm"
            style={{ color: 'var(--error, #b00020)', cursor: 'pointer' }}
            onClick={() => {
              if (!window.confirm('Supprimer définitivement cet événement et ses retours ?')) return;
              run(async () => {
                await deleteEvent(routine.id);
                onDeleted();
              });
            }}
          >
            Supprimer l'événement
          </button>
        </div>

        {actionError && (
          <div className="plai-error mt-2" role="alert">
            {actionError}
          </div>
        )}
      </div>

      <ExportButton targetId="event-export-root" fileName={routine.nom} />

      <div className="plai-card mt-4">
        <h2 className="font-serif text-lg mb-2">Retours de l'élève</h2>
        <p className="text-xs text-[var(--text3)] mb-2">
          Une information pour ajuster le prochain scénario. L'outil n'en tire aucune conclusion sur l'élève.
        </p>
        {retours.length === 0 ? (
          <div className="plai-empty">Aucun retour pour l'instant.</div>
        ) : (
          <ul className="flex flex-col gap-3">
            {retours.map((r) => (
              <li key={r.id} className="border rounded-lg p-2" style={{ borderColor: 'var(--border)' }}>
                <strong>{RETOUR_LABELS[r.retour]}</strong>
                <span className="text-sm text-[var(--text3)] ml-2">
                  {new Date(r.created_at).toLocaleString('fr-BE')}
                </span>
                <FormField
                  label="Votre note (facultative)"
                  help="Ce qui s'est passé, ce que vous ajusterez. Visible uniquement par vous."
                  style={{ marginTop: 8, marginBottom: 0 }}
                >
                  <textarea
                    className="plai-input"
                    rows={2}
                    placeholder='ex: "Le remplaçant est arrivé en retard, il a fallu attendre 10 minutes dans le couloir."'
                    value={notes[r.id] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  />
                </FormField>
                <button
                  className="plai-btn mt-2"
                  type="button"
                  disabled={(notes[r.id] ?? '') === (r.note_enseignant ?? '')}
                  onClick={() =>
                    run(async () => {
                      const updated = await updateRetourNote(r.id, notes[r.id] ?? '');
                      setRetours((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
                    })
                  }
                >
                  Enregistrer la note
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Ajouter la section Événements au Dashboard**

Dans `src/components/Dashboard.tsx` :

Ajouter aux imports :

```tsx
import { listEvents, listRetourRoutineIds } from '../lib/events';
import { groupEvents, todayInBrussels } from '../lib/eventLogic';
```

Remplacer l'interface des props :

```tsx
interface DashboardProps {
  onCreateNew: () => void;
  onOpenRoutine: (routineId: string) => void;
  onOpenCommunication: (boardId: string) => void;
  onOpenCommunicationDefaults: () => void;
}
```

par :

```tsx
interface DashboardProps {
  onCreateNew: () => void;
  onOpenRoutine: (routineId: string) => void;
  onOpenCommunication: (boardId: string) => void;
  onOpenCommunicationDefaults: () => void;
  onCreateEvent: () => void;
  onOpenEvent: (routineId: string) => void;
}
```

Ajouter `evenement: 'Événement',` à `RENDU_LABELS` (obligatoire : le `Record` doit couvrir toutes les valeurs de `RenduType`).

Remplacer la signature :

```tsx
export function Dashboard({
  onCreateNew,
  onOpenRoutine,
  onOpenCommunication,
  onOpenCommunicationDefaults,
}: DashboardProps) {
```

par :

```tsx
export function Dashboard({
  onCreateNew,
  onOpenRoutine,
  onOpenCommunication,
  onOpenCommunicationDefaults,
  onCreateEvent,
  onOpenEvent,
}: DashboardProps) {
```

Après `const [boards, setBoards] = ...` ajouter :

```tsx
  const [events, setEvents] = useState<Routine[]>([]);
  const [retourIds, setRetourIds] = useState<Set<string>>(new Set());
```

Remplacer le `useEffect` de chargement :

```tsx
  useEffect(() => {
    Promise.all([listRoutines(), listCommunicationBoards()])
      .then(([routinesData, boardsData]) => {
        setRoutines(routinesData);
        setBoards(boardsData);
      })
```

par :

```tsx
  useEffect(() => {
    Promise.all([listRoutines(), listCommunicationBoards(), listEvents(), listRetourRoutineIds()])
      .then(([routinesData, boardsData, eventsData, retourIdsData]) => {
        setRoutines(routinesData.filter((r) => r.type_rendu !== 'evenement'));
        setBoards(boardsData);
        setEvents(eventsData);
        setRetourIds(retourIdsData);
      })
```

(le reste de la chaîne `.catch(...)` et `.finally(...)` est inchangé).

Juste avant `return (`, ajouter :

```tsx
  const grouped = groupEvents(events, todayInBrussels());

  const renderEventGroup = (title: string, list: Routine[], showRetourBadge: boolean) =>
    list.length === 0 ? null : (
      <div className="mb-3" key={title}>
        <h3 className="text-sm font-medium mb-1">{title}</h3>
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
```

et ajouter `formatEventDate` à l'import de `../lib/eventLogic` (donc : `import { groupEvents, todayInBrussels, formatEventDate } from '../lib/eventLogic';`).

Insérer, juste **avant** le bloc `<div className="flex items-center justify-between mt-8 mb-2">` qui ouvre la section « Communication » :

```tsx
      <div className="flex items-center justify-between mt-8 mb-2">
        <h2 className="font-serif text-lg">Événements</h2>
        <button className="plai-btn" type="button" onClick={onCreateEvent}>
          + Nouvel événement
        </button>
      </div>
      <p className="text-xs text-[var(--text3)] mb-3">
        Un scénario court pour préparer un élève à un événement précis : remplaçant, sortie, exercice d'évacuation.
      </p>
      {!loading && events.length === 0 && <div className="plai-empty">Aucun événement pour l'instant.</div>}
      {renderEventGroup("Aujourd'hui", grouped.aujourdhui, true)}
      {renderEventGroup('À venir', grouped.aVenir, false)}
      {renderEventGroup('Passés', grouped.passes, true)}
      {renderEventGroup('Archivés', grouped.archives, false)}
```

- [ ] **Step 3: Brancher les vues dans `App.tsx`**

Ajouter aux imports :

```tsx
import { EventEditor } from './components/EventEditor/EventEditor';
import { EventDetail } from './components/EventView/EventDetail';
import { EventView } from './components/EventView/EventView';
import { RetourScreen } from './components/EventView/RetourScreen';
```

Ajouter au type `View` :

```tsx
  | { name: 'event-editor'; modelId?: string }
  | { name: 'event-detail'; routineId: string }
  | { name: 'event-student'; routineId: string }
  | { name: 'event-retour'; routineId: string };
```

(le `;` final se déplace après la dernière ligne ; la ligne `| { name: 'communication-defaults' }` perd son `;`).

Avant le `return (` final du Dashboard, ajouter :

```tsx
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
```

Dans le `<Dashboard ... />` final, ajouter deux props :

```tsx
      onCreateEvent={() => setView({ name: 'event-editor' })}
      onOpenEvent={(routineId) => setView({ name: 'event-detail', routineId })}
```

- [ ] **Step 4: Vérifier typecheck, tests et build**

Run: `npm run typecheck && npx vitest run && npx vite build`
Expected: tout PASS ; le build termine sans erreur.

- [ ] **Step 5: Commit**

```bash
git add src/components/EventView/EventDetail.tsx src/components/Dashboard.tsx src/App.tsx
git commit -m "feat(evenement): vue enseignante, section tableau de bord et routage"
```

---

### Task 8: Mise en base, déploiement et smoke test (étape soumise à l'accord de JF)

**Files:**
- Modify: `supabase/functions/decouper-scenario-evenement/logic.test.ts` (ajout d'un test avec une réponse réelle)

**Interfaces:**
- Consumes : tout ce qui précède.
- Produces : base et edge function à jour, application vérifiée en conditions réelles.

Cette tâche modifie la production (base partagée « Flashfwb » et fonctions). **Ne commencer l'étape 2 qu'après une confirmation écrite de JF dans le chat.** L'étape 1 est en lecture seule.

- [ ] **Step 1: Vérifier l'état réel de la base (lecture seule)**

Dans l'éditeur SQL du projet `otiorljbujqzruulmqrs`, exécuter :

```sql
select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid = 'public.ritu_routines'::regclass and contype = 'c';

select count(*) as nb_routines, count(*) filter (where type_rendu not in ('sequentiel','emploi_du_temps','grille')) as hors_types
from public.ritu_routines;

select to_regclass('public.ritu_event_retours') as table_existante;
```

Expected : la contrainte sur `type_rendu` est listée (noter son nom) ; `hors_types = 0` ; `table_existante` vaut `NULL`. Si `hors_types > 0` ou si la table existe déjà, s'arrêter et rapporter à JF.

- [ ] **Step 2: Répétition de la migration dans une transaction annulée (après accord de JF)**

Dans l'éditeur SQL, coller le contenu de `supabase/migrations/20261012000000_add_ritu_evenements.sql` entouré de `begin;` au début et `rollback;` à la fin, exécuter, puis coller et exécuter `supabase/tests/mode-evenement.sql` **dans la même transaction** avant le `rollback` (retirer le `begin;`/`rollback;` du fichier de test pour cet essai). 

Expected : aucune erreur, huit lignes `OK 1` à `OK 8` en notices, et rien n'est conservé après le `rollback`.

- [ ] **Step 3: Appliquer la migration (après nouvel accord de JF)**

Coller le contenu de la migration seule (sans `begin`/`rollback`) dans l'éditeur SQL et exécuter. Puis exécuter `supabase/tests/mode-evenement.sql` tel quel (il porte son propre `begin`/`rollback`).

Expected : migration sans erreur ; huit notices `OK`.

- [ ] **Step 4: Déployer l'edge function (après accord de JF)**

Run: `supabase functions deploy decouper-scenario-evenement --project-ref otiorljbujqzruulmqrs`
Expected : déploiement réussi. Le secret `ANTHROPIC_API_KEY` est déjà défini sur le projet pour `simplify-consigne-falc` ; ne pas le réafficher.

- [ ] **Step 5: Capturer une réponse réelle et l'ajouter en test**

**Mise à jour du 2026-10-12 :** la fonction exige désormais une session utilisateur (commit `24f5816`). Le `curl` ci-dessous avec la clé anon doit donc répondre **401 « Session invalide, reconnectez-vous. »** : c'est le test négatif (aucune dépense Anthropic). Le test positif se fait dans l'application, connecté avec un compte enseignant (« Découper en phrases » dans l'éditeur), puisque seul un jeton de session valide passe. Copier alors le texte renvoyé (affiché dans la zone éditable ou visible dans l'onglet Réseau) pour en faire le test de réponse réelle. Vérifications à faire après déploiement : clé anon donne 401 ; sans en-tête Authorization donne 401 ; session valide donne 200 ; préflight OPTIONS sans authentification donne 200.

Test négatif avec la clé anon lue dans `.env` (ne pas l'afficher) :

```bash
set -a; . ./.env; set +a
curl -s -X POST "$VITE_SUPABASE_URL/functions/v1/decouper-scenario-evenement" \
  -H "Authorization: Bearer $VITE_SUPABASE_ANON_KEY" \
  -H "apikey: $VITE_SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"text":"Demain, Madame Leclercq sera absente. Monsieur Dubois la remplace pour la journée. La récréation a lieu à la même heure. À 10 heures, nous irons à la bibliothèque."}'
```

Expected : un JSON `{"text":"..."}` avec une phrase par ligne, sans préambule, sans phrase de réassurance, sans information absente du texte. Si le modèle ajoute du contenu ou de la réassurance, durcir `SYSTEM_PROMPT`, redéployer, recommencer. Faire l'essai sur **cinq textes réels** de classe fournis par JF ou tirés de son vécu (remplaçant, exercice d'évacuation, sortie, changement de local, évaluation).

Ajouter la réponse réelle obtenue pour le texte ci-dessus à `logic.test.ts` :

```ts
Deno.test("extractText lit une réponse réelle capturée le 2026-10-12", () => {
  // Remplacer REPONSE_REELLE par le texte exact renvoyé par l'appel ci-dessus.
  const captured = { content: [{ type: "text", text: REPONSE_REELLE }] };
  assertEquals(extractText(captured), REPONSE_REELLE);
});
```

en définissant `const REPONSE_REELLE = \`...\`;` avec le texte exact copié depuis la réponse (c'est la valeur observée, pas une donnée inventée).

Run: `deno test supabase/functions/decouper-scenario-evenement/logic.test.ts`
Expected: PASS.

- [ ] **Step 6: Smoke test manuel complet**

Run: `npm run dev` puis ouvrir l'URL affichée avec un compte enseignant réel. Cocher chaque point :

1. Créer un événement : titre, date dans 2 jours, rattachement classe, texte collé et découpé, phrases corrigées, pictogramme choisi pour chaque étape, aide renseignée. Le bouton « Créer » reste inactif avec une raison lisible tant qu'un élément manque.
2. Le Dashboard affiche l'événement dans « À venir ». Il n'apparaît pas dans la liste des planches.
3. Ouvrir le détail : étapes dans l'ordre, aide en dernier, réserve de preuve visible.
4. Mode élève : un écran par étape, texte Arial grand, 🔊 lit la phrase, « Précédent » désactivé au premier écran, « Terminé » à la fin, « Relire depuis le début » fonctionne. Un appui bref sur « Adulte » ne quitte pas ; un appui de 2 secondes quitte.
5. « Demander le retour » est désactivé avec explication tant que la date n'est pas atteinte. Modifier la date au jour même : le bouton s'active.
6. Retour de l'élève : choisir « Comme prévu » enregistre et affiche « Merci ». Le détail liste le retour ; la note s'enregistre ; le Dashboard affiche « Retour reçu ».
7. Export PDF : une page A4 avec titre, date, étapes, aide, réserve et logo.
8. « Reprendre comme modèle » : l'éditeur est pré-rempli, date et code élève vides.
9. Archiver : l'événement passe dans « Archivés », le bouton de retour est désactivé ; désarchiver le remet en ordre.
10. Provoquer une erreur : couper le réseau pendant « Créer » ; un message d'erreur s'affiche et le Dashboard ne contient aucun événement vide.
11. **RLS entre deux comptes** : avec un second compte enseignant, vérifier qu'il ne voit ni l'événement ni ses retours, et qu'ouvrir directement l'identifiant dans l'application donne « Événement introuvable. ».
12. Navigation au clavier et lecteur d'écran (au minimum : tabulation dans l'éditeur, étiquettes lues, `aria-live` sur le changement d'étape).
13. Mobile : redimensionner à 375 px de large ; aucun défilement horizontal, cibles tactiles suffisantes.

Expected : les 13 points passent. Tout échec est corrigé (test d'abord quand c'est de la logique) avant de poursuivre.

- [ ] **Step 7: Commit**

```bash
git add supabase/functions/decouper-scenario-evenement/logic.test.ts supabase/functions/decouper-scenario-evenement/logic.ts
git commit -m "test(evenement): réponse réelle capturée de la fonction de découpe"
```

---

### Task 9: Revue globale et mise en ligne (sur demande de JF)

**Files:** aucun nouveau fichier.

- [ ] **Step 1: Revue globale de la branche**

Dispatcher une revue indépendante de `feature/mode-evenement` contre `docs/superpowers/specs/2026-10-12-mode-evenement-design.md` : couverture des exigences, cohérence des types, accessibilité du mode élève, absence de clé exposée, absence de `console.log` de données utilisateur. Corriger tout écart constaté.

- [ ] **Step 2: Vérifications finales**

Run: `npm run typecheck && npx vitest run && npx vite build`
Expected: tout PASS, build sans erreur.

Run: `git status --short`
Expected : seuls les fichiers étrangers connus restent non suivis (`.claude/`, `PRODUCT.md`, `deno.lock`, `supabase/.temp/`).

- [ ] **Step 3: Fusion et push (uniquement si JF le demande)**

Chaque push sur `main` redéploie Vercel. Attendre la demande explicite de JF, puis :

```bash
git switch main
git merge --no-ff feature/mode-evenement
git push origin main
```

Expected : déploiement Vercel sans erreur ; vérifier https://rituactif.vercel.app après le déploiement (créer et ouvrir un événement de test, puis le supprimer).

- [ ] **Step 4: Suivi hors de ce plan**

Notés pour plus tard, non réalisés ici : mise à jour de la vignette portail PLAI (`projets/portail-plai/src/data/apps.ts`) avec les références RISS de la spec §2 ; mode d'emploi HTML PLAI ; note dans la mémoire du projet.
