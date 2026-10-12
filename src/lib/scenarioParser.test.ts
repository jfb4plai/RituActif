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
