// rituactif/supabase/functions/decouper-scenario-evenement/index.ts
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { buildAnthropicRequestBody, extractText, isTruncated } from "./logic.ts";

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

    if (text.length > 4000) {
      return new Response(
        JSON.stringify({ error: "Texte trop long (4000 caractères maximum), découpez-le en deux." }),
        { status: 400, headers: jsonHeaders }
      );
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
    if (isTruncated(data)) {
      return new Response(
        JSON.stringify({ error: "Texte trop long pour être découpé en une fois, découpez-le en deux." }),
        { status: 422, headers: jsonHeaders }
      );
    }
    return new Response(JSON.stringify({ text: extractText(data) }), { headers: jsonHeaders });
  } catch (error) {
    console.error("Error splitting scenario:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: jsonHeaders });
  }
});
