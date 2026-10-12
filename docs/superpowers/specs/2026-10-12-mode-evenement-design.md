# RituActif, mode « Événement » (scénario d'anticipation) : design

Date : 2026-10-12
Statut : brouillon à valider par JF
Chemin d'exécution : spec, puis plan (`writing-plans`), puis exécution

## 1. Intention

### Ce que JF a dit
- Le point de départ est l'idée n°1 de la routine hebdomadaire du 2026-10-12 : une banque de scénarios sociaux personnalisables pour élèves TSA, qui permet d'anticiper un événement précis de classe.
- Le développement doit s'appuyer sur des sources RISS robustes.
- Décision 1 : construire un **module dans RituActif**, pas une app séparée.
- Décision 2 : l'élève consulte le scénario **dans la session enseignant** (comme les planches actuelles), plus un **export PDF**. Pas de lien public.

### Ce que cette spec suppose (à corriger si faux)
- Le besoin de terrain visé est l'événement ponctuel non récurrent (prof remplaçant, exercice d'évacuation, sortie, changement d'horaire). Les routines répétées restent le domaine des planches existantes.
- L'enseignant écrit le contenu. L'IA ne fait que découper en phrases courtes un texte fourni par l'enseignant.
- L'élève est le lecteur, mais pas l'utilisateur du compte. L'enseignant ouvre le mode élève sur la tablette.

### Critère de succès
Un enseignant FWB crée en moins de cinq minutes un scénario pour un événement de la semaine suivante, le lit avec l'élève, puis le laisse en consultation autonome sur la tablette de classe. Après l'événement, il note en un geste comment l'élève l'a vécu. Il réutilise le scénario comme modèle pour la fois suivante.

## 2. Fondement scientifique (vérifié RISS le 2026-10-12)

| Affirmation utilisée | Source RISS | Poids |
|---|---|---|
| Les outils numériques TSA donnent des résultats « prometteurs » mais hétérogènes, non établis. Les scénarios sociaux informatisés ont des effets rapportés (Hagiwara & Myles 1999, Bernard-Opitz 2001). Les acquis se généralisent mal aux situations réelles | Garnier 2017, `hal-01634962` (revue FIRAH, 60 références) | Revue, lue en partie (texte tronqué) |
| Les interventions en cabinet se transfèrent mal. Les assistances in situ (tablette en classe) répondent à ce problème. Les assistants à étapes texte et image réduisent l'anxiété et la charge cognitive de planification. Le numérique est plus discret, portable, et allège la préparation des supports | Mazon, Fage & Sauzéon 2017, `hal-01939720` ; Fage, Mazon & Sauzéon 2018, `hal-01804536` | Revues, lues en partie (texte tronqué). Efficacité démontrée pour des tâches, pas pour l'anticipation d'un événement : **extrapolation** |
| Application sur tablette utilisée de façon autonome en classe ordinaire par des collégiens TSA. Conception participative. Perspective d'autodétermination | Mazon 2019, `tel-02448909` | Thèse, résumé et début lus seulement |
| La tablette circule dans tous les lieux de vie de l'enfant | Mercier, Bourdet & Bourdon 2016, `hal-01492695` | Extrait lu |
| L'intolérance au changement imprévu est un critère du TSA | Berthelemy 2021, `dumas-03428848` | Mémoire (poids faible) |

Hors corpus RISS : la méthode des histoires sociales de Carol Gray est réelle, mais aucune source RISS ne la traite directement. Elle n'est pas citée comme preuve. La structure de phrases de cette méthode n'est pas encodée dans l'outil.

Conséquence de produit : le module ne promet aucun effet sur l'anxiété. Voir §9.

Les références Mazon et Fage sont des travaux français (collégiens en ULIS). La transposition au contexte FWB (enseignement ordinaire, pôles territoriaux) est une hypothèse.

## 3. Périmètre

### Inclus (v1)
1. Nouveau type de rendu `evenement` dans `ritu_routines`, avec date d'événement et archivage.
2. Éditeur d'événement : titre, date, rattachement (classe ou code élève anonyme), étapes (phrase + pictogramme), étape finale « Si j'ai besoin d'aide ».
3. Découpe en phrases par IA, par une **nouvelle** edge function (voir §5), toujours dans une zone éditable (80/20).
4. Mode élève plein écran, un écran par étape, sortie volontairement difficile.
5. Retour de l'élève après l'événement (« Comme prévu » ou « Différent ») et note libre de l'enseignant.
6. Section « Événements » du Dashboard (à venir, passés, archivés).
7. « Reprendre comme modèle » : ouvre l'éditeur pré-rempli à partir d'un événement existant (couvre la correction après retour et la réutilisation).
8. Export PDF A4 (Arial 12).
9. Purge automatique des retours au 1er septembre.

### Exclu (v1)
- Lien public ou QR sans compte (décision de JF ; brique d'accès anonyme à concevoir séparément si besoin).
- Bibliothèque de scénarios génériques, génération de scénario entier par l'IA.
- Statistiques ou courbes de retours.
- Édition en place d'un événement existant. Les étapes ne changent pas ; on utilise « Reprendre comme modèle ». Seules la date et l'archivage sont modifiables, ce qui suit le comportement actuel de `RoutineEditor` (création seule).
- Pictogrammes sur les boutons de retour (texte et symbole décoratif en v1).
- Vignette portail PLAI et guide (tâche séparée à la fin, comme pour RituActif).

## 4. Modèle de données

Projet Supabase : « Flashfwb » (`otiorljbujqzruulmqrs`), déjà celui de RituActif. Toutes les tables restent préfixées `ritu_`. Un `grep -rIn "create table"` sur le workspace n'a trouvé aucun nom en conflit avec `ritu_event_retours`.

Migration `supabase/migrations/20261012000000_add_ritu_evenements.sql` (**ne pas appliquer sans accord explicite de JF**, voir §10) :

```sql
-- 1. Nouveau type de rendu. Toute contrainte CHECK portant sur type_rendu est supprimée par
--    recherche dans pg_constraint (le nom réel n'est pas supposé), puis recréée à quatre valeurs.
--    Voir le plan, Task 2, pour le bloc DO complet.
alter table public.ritu_routines add constraint ritu_routines_type_rendu_check
  check (type_rendu in ('sequentiel', 'emploi_du_temps', 'grille', 'evenement'));

alter table public.ritu_routines add column date_evenement date;
alter table public.ritu_routines add column archive_at timestamptz;
alter table public.ritu_routines add constraint ritu_routines_evenement_date_check
  check (type_rendu <> 'evenement' or date_evenement is not null);

-- 2. Étape d'aide : au plus une par événement
alter table public.ritu_steps add column est_aide boolean not null default false;
create unique index ritu_steps_une_aide_par_routine
  on public.ritu_steps (routine_id) where est_aide;

-- 3. Retours de l'élève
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
  using (exists (
    select 1 from public.ritu_routines r
    where r.id = ritu_event_retours.routine_id and r.user_id = auth.uid()))
  with check (exists (
    select 1 from public.ritu_routines r
    where r.id = ritu_event_retours.routine_id and r.user_id = auth.uid()));

-- Grants Data API (obligatoires pour toute nouvelle table ; la règle s'applique
-- aux projets existants dès le 30/10/2026). Pas d'accès anon : rien n'est public.
grant select, insert, update, delete on public.ritu_event_retours to authenticated;
grant select, insert, update, delete on public.ritu_event_retours to service_role;

-- 4. Purge au 1er septembre, même mécanisme que ritu_purge_phrases_log
create or replace function public.ritu_purge_event_retours() returns void
language sql security definer set search_path = public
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
select cron.schedule('ritu-purge-event-retours-daily', '15 3 * * *',
  $$select public.ritu_purge_event_retours();$$);
```

Notes :
- La RLS suit le patron existant (`EXISTS` sur une **autre** table, `ritu_routines`), donc aucune récursion auto-référentielle.
- L'ordre « aide en dernier » n'est pas imposé par la base : l'éditeur et `events.ts` le garantissent (§6).
- Les événements eux-mêmes ne sont pas purgés automatiquement : l'enseignant les supprime ou les archive. Le contenu reste sous contrôle de l'enseignant.

## 5. Edge function de découpe : `decouper-scenario-evenement`

La fonction existante `simplify-consigne-falc` **ne convient pas telle quelle**. Son prompt impose « maximum 6 mots, un seul verbe d'action à l'infinitif ou à l'impératif » : adapté à une consigne d'action, inadapté à une phrase descriptive comme « Madame Leclercq sera absente demain ». Une fonction distincte est créée, selon le même patron que `simplify-consigne-falc` (même projet, mêmes en-têtes CORS, même contrôle d'authentification, tests de `logic.ts` en Deno).

Prompt système, règles obligatoires :
1. Une phrase par ligne, sans numérotation ni puce, une seule idée par phrase.
2. Phrases courtes, vocabulaire courant, noms et lieux du texte conservés tels quels.
3. Ordre du texte d'origine conservé.
4. **Ne rien ajouter** : aucune information, aucune étape, aucun lieu absents du texte.
5. **Aucune phrase de réassurance ou de promesse** (« tout va bien se passer », « tu n'auras pas peur ») ni description de ce que l'élève ressent.
6. Pas de préambule ni de commentaire (« Voici », « Bien sûr »).

Le résultat arrive dans une zone éditable (même interaction que `FalcSimplifyPanel`) : l'enseignant corrige, supprime, ajoute avant validation. Le bandeau de réserve affiché précise que la découpe est une aide de mise en forme, pas une vérification du contenu. Longueur maximale des phrases, nombre maximal d'étapes et `max_tokens` : à régler par essais sur 5 à 10 textes réels de classe lors de l'exécution, pas fixés ici.

## 6. Composants et fichiers

Tout le code neuf est isolé pour permettre une extraction ultérieure.

| Fichier | Rôle |
|---|---|
| `src/lib/eventLogic.ts` | Fonctions pures, testées sans Supabase : `eventStatus(event, today)` renvoie `a_venir`, `aujourdhui`, `passe` ou `archive` ; `orderStepsAideLast(steps)` ; `isRetourValid(value)` ; `groupEvents` ; `validateEventDraft` ; `todayInBrussels` |
| `src/lib/events.ts` | Accès Supabase : création (avec retour arrière si les étapes échouent), liste, date, archivage, suppression, retours |
| `src/lib/scenarioParser.ts`, `src/lib/scenario.ts` | Parseur de la réponse de l'IA (conserve les chiffres initiaux des phrases) et appel de l'edge function |
| `src/lib/types.ts` | `RenduType` + `'evenement'` ; `Routine` + `date_evenement`, `archive_at` ; `RoutineStep` + `est_aide` ; `EventRetour` |
| `src/components/EventEditor/EventEditor.tsx` | Éditeur. Prop optionnelle `initial` pour « Reprendre comme modèle » (étapes copiées, **code élève et date non copiés**) |
| `src/components/EventEditor/ScenarioSplitPanel.tsx` | Zone de découpe IA, calquée sur `FalcSimplifyPanel` |
| `src/components/EventView/EventView.tsx` | Mode élève, un écran par étape |
| `src/components/EventView/RetourScreen.tsx` | Écran de retour de l'élève |
| `src/components/EventView/EventDetail.tsx` | Vue enseignant : aperçu, ouverture du mode élève, « Demander le retour », retours reçus avec note, PDF, modification de la date, archivage, modèle |
| `supabase/functions/decouper-scenario-evenement/` | Edge function (§5) |

Fichiers existants modifiés (ajouts minimaux) :
- `App.tsx` : vues `event-editor`, `event-detail`, `event-student`, `event-retour`.
- `Dashboard.tsx` : section « Événements » ; `RENDU_LABELS` reçoit `evenement` (obligatoire pour compiler) ; la liste des planches **exclut** `type_rendu = 'evenement'`.
- `RoutineEditor.tsx` : aucune modification ; l'option `evenement` n'est pas proposée dans son sélecteur.
- `StepEditor.tsx` : nouvelle prop optionnelle `showTextOverride` (défaut `true`). `EventEditor` la passe à `false`, car le texte est toujours affiché pour un événement.
- `PlancheView` : un `evenement` ne s'ouvre jamais ici ; le routage de `App.tsx` envoie vers `EventDetail`.

## 7. Parcours et comportements

### 7.1 Création
Champs de l'éditeur (guidage contextuel obligatoire PLAI : label, placeholder concret FWB, aide sous le champ) :

| Champ | Placeholder | Aide |
|---|---|---|
| Titre de l'événement | `ex: "Visite de la ferme pédagogique"` | Sert à retrouver l'événement dans votre tableau de bord. L'élève ne le voit pas. |
| Date de l'événement | sélecteur de date | Détermine quand l'événement passe dans « Passés » et quand vous pouvez demander le retour de l'élève. |
| Rattachement | classe, ou élève (code anonyme) | Un code suffit à retrouver le scénario. Jamais de nom réel d'élève. |
| Code élève anonyme | `ex: Élève-7` | Idem. |
| Texte à découper (optionnel) | `ex: "Demain, Madame Leclercq sera absente. Monsieur Dubois la remplace pour la journée. La récréation a lieu à la même heure."` | Collez votre texte tel que vous le diriez. Il sera proposé en phrases courtes à corriger. Vous gardez la main sur chaque phrase. |
| Phrase de l'étape | `ex: "Monsieur Dubois remplace Madame Leclercq demain."` | Une idée par phrase. Écrivez comme vous parleriez à cet élève. |
| Pictogramme | recherche ARASAAC ou image personnelle | Un pictogramme par phrase. Vous le validez à chaque fois. |
| Étape d'aide (« Si j'ai besoin d'aide ») | `ex: "Je vais voir Madame Henrard, l'éducatrice, dans le local de pause."` | Doit décrire une aide réelle de votre classe, sinon l'élève ne pourra pas l'utiliser. Cette étape est toujours la dernière. |

L'étape d'aide est obligatoire pour valider la création. Le bouton « Créer l'événement » reste désactivé avec un message de raison lisible tant que le titre, la date, au moins une étape avec pictogramme, ou l'étape d'aide manque (même patron que `RoutineEditor`).

### 7.2 Dashboard
Section « Événements » sous les planches, groupée en À venir (date croissante), Aujourd'hui, Passés (retour à demander ou à consulter), Archivés (repliés). Un badge indique « Retour reçu » ou « Retour à demander ».

### 7.3 Mode élève (`EventView`)
- Plein écran. Un écran par étape : pictogramme (min 160 px), phrase en **Arial**, 24 px minimum, contraste AA, bouton 🔊 (synthèse vocale existante, `lib/tts.ts`), « Précédent » et « Suivant » de 56 px minimum.
- L'indicateur de progression est affiché sous forme de points, pas de pourcentage ni de minuterie.
- Aucun son automatique, aucune animation, aucune minuterie.
- Dernier écran : l'étape d'aide, puis « Terminé ».
- **Sortie réservée à l'adulte** : un petit bouton « Adulte » exige un appui de 2 secondes (`useHoldToSelect` avec `{ holdMs: 2000, selectOnRelease: false }`). Raison : la session enseignant donne accès au tableau de bord (autres codes élèves). L'appui long ne rend pas l'accès impossible, il évite la sortie accidentelle. Ce risque existe déjà pour les vues de RituActif et reste accepté en v1.

### 7.4 Retour de l'élève
Disponible quand la date d'événement est atteinte (statut `aujourdhui` ou `passe`). L'enseignant clique « Demander le retour » : `RetourScreen` pose la question « C'était comment par rapport au scénario ? » avec deux boutons, « Comme prévu » et « Différent », chacun avec un bouton 🔊 pour l'écoute. Un seul retour par demande, une confirmation « Merci » puis retour à l'écran adulte avec la même sortie par appui long. L'enseignant peut ajouter une `note_enseignant` libre (ce qui s'est passé, ce qu'il ajustera). Plusieurs retours sur un même événement sont autorisés (plusieurs séances).

Le retour est une information pour l'enseignant. L'outil n'en déduit rien, ne calcule rien et ne produit aucune alerte.

### 7.5 PDF
Export du scénario complet sur une page A4 : titre, date, liste des étapes avec pictogramme et phrase (**Arial 12** pour l'impression), étape d'aide en dernier, bandeau de réserve (§9) et logo PLAI. Réutilise `ExportButton` (`html2pdf.js`).

## 8. États et erreurs

- Les messages d'erreur reprennent le patron de `PlancheView` : l'erreur réelle de chargement est affichée dans un `role="alert"`, jamais avalée.
- Échec de la découpe IA : message dans le panneau, la saisie manuelle reste possible.
- Pictogramme manquant : étape signalée par numéro (patron `RoutineEditor`).
- Événement sans étape d'aide en base (données incohérentes) : `EventView` n'invente rien et affiche les étapes présentes ; l'éditeur empêche ce cas à la création.
- Suppression d'une étape en brouillon : confirmation (patron existant).
- Archivage : réversible. Suppression d'un événement : confirmation explicite, irréversible (cascade sur étapes et retours).

## 9. Garde-fous et conformité PLAI

- **Réserve de preuve** affichée côté enseignant (éditeur et PDF), jamais à l'élève : « À relire avec l'élève avant l'événement. L'effet de ce format sur l'anxiété n'est pas démontré par la recherche. Ne remplace pas un accompagnement en place. »
- **Split 80/20** : l'IA ne rédige pas, elle découpe un texte de l'enseignant, dans une zone éditable ; rien n'est enregistré sans validation de l'enseignant.
- **Aucune décision automatique sur l'élève** : le retour n'alimente aucun score ni recommandation.
- **Singularité de l'enseignant** : pas de modèle imposé. Les placeholders sont des exemples, pas une trame obligatoire.
- **Données** : code élève anonyme uniquement. Le champ phrase peut contenir des prénoms d'adultes et des lieux, ce qui est signalé sous le champ. RLS `auth.uid() = user_id` sur toutes les tables ; aucune politique `anon`. Aucune clé exposée côté frontend.
- **Rétention** : retours purgés au 1er septembre (pg_cron) ; événements supprimés par l'enseignant.
- **Accessibilité** : police min 16 px (24 px en mode élève), cibles tactiles min 44 px (56 px en mode élève), contraste AA, `aria-live` sur les états de chargement et de sauvegarde, `FormField` pour tous les champs, mode sombre hérité des tokens existants.
- **Exemples FWB** : titulaire, éducatrice, remplaçant, récréation, exercice d'évacuation, ferme pédagogique. Pas de vocabulaire français (collège, lycée).
- **Branding** : classes `plai-*` et tokens existants.
- **Limites à dire à l'utilisateur** : l'outil ne remplace pas un accompagnement, ne prouve rien sur l'anxiété, ne génère pas le contenu et n'est consultable que sur un appareil où l'enseignant est connecté.

## 10. Plan d'exécution et validation

Ordre prévu (détaillé dans le plan) :
1. Types, fonctions pures de `events.ts` et leurs tests (statut, ordre de l'aide, validation du retour).
2. Migration SQL **écrite mais non appliquée**. Application seulement après accord explicite de JF, d'abord dans une transaction annulée pour vérifier le nom réel de la contrainte et l'absence de lignes en conflit.
3. Edge function et ses tests de `logic.ts`, essais sur textes réels.
4. Éditeur, mode élève, retour, détail enseignant, Dashboard, routage.
5. Export PDF.
6. Smoke test manuel complet dans le navigateur avec un compte réel : création, découpe, mode élève, sortie par appui long, retour, PDF, modèle, archivage, et **RLS entre deux utilisateurs** (un second compte ne voit ni l'événement ni les retours).
7. Revue globale finale par sous-agent après la dernière tâche, puis `vite build` sans erreur avant tout `git push` (branche `main`).
8. Mise à jour de la vignette portail PLAI (tâche séparée, avec les références de §2).

### Tests automatisés
- `events.test.ts` : `eventStatus` aux bornes (veille, jour J, lendemain, archivé), fuseau Europe/Brussels avec `today` injecté ; `orderStepsAideLast` ; `isRetourValid`.
- `logic.test.ts` (Deno) de la nouvelle edge function, sur le patron de `simplify-consigne-falc/logic.test.ts` : extraction des lignes, rejet des préambules, **au moins une réponse réelle capturée** (leçon RituActif du 2026-07-09 : ne pas tester un mapper sur des mocks inventés).
- Test SQL de la contrainte `evenement` ⇒ date non nulle et de l'unicité de l'étape d'aide.

## 11. Risques

| Risque | Mitigation |
|---|---|
| Efficacité du format non démontrée | Réserve de preuve, aucune promesse sur la fiche portail |
| Le prompt d'IA ajoute de la réassurance ou des détails | Règles 4 et 5, zone éditable, essais sur textes réels avant livraison |
| L'élève sort du mode élève et voit d'autres codes élèves | Appui long de 2 s ; risque déjà présent dans RituActif, accepté en v1 |
| Migration sur une table en production | Transaction annulée d'abord, accord de JF, nom de contrainte vérifié |
| L'appropriation réelle par les enseignants est inconnue | Mesurer l'usage réel après quelques semaines avant tout développement supplémentaire (lien public, bibliothèque) |
| Transposition France vers FWB des études citées | Signalée en §2 ; recette avec des enseignants du Pôle |

## 12. Modifications par rapport au design présenté en discussion

1. La fonction de découpe existante n'est **pas** réutilisée : nouvelle edge function au prompt adapté (§5).
2. « Reprendre comme modèle » passe dans la v1 : sans lui, corriger un scénario après un retour impose de tout ressaisir.
3. Sortie du mode élève par appui long de 2 s, ajoutée à cause de l'accès par session enseignant.
4. `StepEditor` reçoit une prop pour masquer le réglage de texte, inutile pour un événement.
