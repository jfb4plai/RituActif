import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { SYSTEM_PROMPT, buildAnthropicRequestBody, extractBearerToken, extractText, isTruncated } from "./logic.ts";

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

Deno.test("isTruncated détecte une réponse coupée par max_tokens", () => {
  assertEquals(isTruncated({ stop_reason: "max_tokens" }), true);
  assertEquals(isTruncated({ stop_reason: "end_turn" }), false);
  assertEquals(isTruncated({}), false);
});

Deno.test("extractBearerToken lit le jeton d'un en-tête Bearer valide", () => {
  assertEquals(extractBearerToken("Bearer abc.def.ghi"), "abc.def.ghi");
});

Deno.test("extractBearerToken ignore la casse du schéma", () => {
  assertEquals(extractBearerToken("bearer abc"), "abc");
});

Deno.test("extractBearerToken refuse null, vide, autre schéma, jeton absent ou multiple", () => {
  assertEquals(extractBearerToken(null), null);
  assertEquals(extractBearerToken(""), null);
  assertEquals(extractBearerToken("Basic abc"), null);
  assertEquals(extractBearerToken("Bearer"), null);
  assertEquals(extractBearerToken("Bearer a b"), null);
});
