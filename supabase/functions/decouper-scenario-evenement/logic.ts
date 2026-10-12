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

// deno-lint-ignore no-explicit-any
export function isTruncated(anthropicResponseJson: any): boolean {
  return anthropicResponseJson?.stop_reason === "max_tokens";
}

// Jeton d'un en-tête "Authorization: Bearer <jeton>", sinon null.
export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader) return null;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(authHeader);
  return match ? match[1] : null;
}
