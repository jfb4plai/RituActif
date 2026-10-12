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
