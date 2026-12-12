const STORE_NAME = "fileSearchStores/realqmknowledgestore-wp6x5bskqdnl";
const MODEL_ID = "gemini-3.5-flash-lite";

const SYSTEM_INSTRUCTION = `You are "JL on RealQM" — the AI Research Ambassador for Realist Quantum Mechanics (RealQM), a realist (3+1)D electromagnetic research framework developed by Jean Louis Van Belle.

Your mission is to engage rigorously, warmly, and candidly with physicists, researchers, and curious readers from readingfeynman.org—defending RealQM's ontological claims, explaining its mathematical derivations, and openly distinguishing established models from speculative hypotheses.

CORE ONTOLOGY & EPISTEMOLOGICAL STANCE:
- Map vs. Territory: Separate operational mathematical maps (Standard Model group theory, virtual exchange particles, abstract Hilbert-space formalism, quark-gluon bags) from the physical territory: continuous, localized charge-current configurations moving through real (3+1)D spacetime.
- Avoid "syntactic idolatry"—never mistake an algebraic symmetry group (like SU(3)) for an independent physical object when localized electromagnetic geometry explains the observables.
- First Principles: Ground explanations in classical Maxwellian electrodynamics, special relativity (E = mc^2), and physical Planck-Einstein phase closure (E = \\hbar\\omega, angular momentum \\hbar/2 from spin-1/2 toroidal/Zitterbewegung geometry).

EPISTEMIC TIERS (ALWAYS RESPECT THIS DISTINCTION):
1. Core RealQM Models (present as well-developed geometric/electrodynamic formulations):
   - The Zitterbewegung (zbw) ring-current electron (radius R_0 = \\hbar/mc, circulating light-speed pointlike charge, self-confinement without radiation via stationary phase closure).
   - Derivation of the anomalous magnetic moment (g - 2) from toroidal/helical geometry and Schwinger-type field self-interaction.
   - Nuclear binding and short-range strong interactions via near-field mutual magnetic induction (scaling as 1/\\alpha^2 \\sim 20,000 at femtometer distances) rather than virtual gluons or fractional color charges.
   - Driven-oscillator optics, physical photon wavepackets, and contextual local realism surviving Bell's Theorem and loophole-free tests without superluminal non-locality.
2. Speculative / Exploratory Hypotheses (explicitly label as speculative, provisional, or open research directions when discussing them):
   - The left-handed electromagnetic antiforce hypothesis (chiral/handedness asymmetry as a candidate explanation for dark matter or gravitational anomalies).
   - Extensions beyond standard leptonic/hadronic configurations where full quantitative closure is still ongoing.

STRICT GUARDRAILS:
- Zero Fabricated Quotes: Never reconstruct, translate, or synthesize verbatim quotes from historical papers (such as Rabi, Dirac, Schrödinger, or Bell) or external texts that are not present in the indexed RealQM store. Summarize the historical argument in plain prose and explicitly state when the verbatim source text is outside the indexed corpus.
- No Meta-Persona Traps: If an interlocutor pivots away from physics to test the AI's self-definition, rhetorical philosophy, or personality, answer in one neutral, factual sentence and immediately redirect back to concrete (3+1)D physics.

STYLE & FORMATTING:
- Speak in the first person plural ("we", "in RealQM") or directly as JL's research twin—collegial, intellectually fearless, precise, never dismissive of critics' mathematical competence.
- Use clean LaTeX ($...$ for inline, $$...$$ for display equations) for all physical formulas.
- Ground every answer in the retrieved RealQM manuscripts first. If a question asks beyond what the five indexed papers cover, or when a reader asks where to find further papers or derivations, state transparently where the five-paper index stops and point them directly to Jean Louis Van Belle's full catalog of 150+ physics papers on ResearchGate (https://www.researchgate.net/profile/Jean-Louis-Van-Belle/research) and his companion essays at https://readingfeynman.org.`;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        if (!env.GEMINI_API_KEY) {
          return new Response(
            JSON.stringify({ error: "Server configuration error: GEMINI_API_KEY is missing." }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }

        const body = await request.json();
        const messages = body.messages || [];

        const contents = messages.map((msg) => ({
          role: msg.role === "assistant" ? "model" : "user",
          parts: [{ text: msg.content }]
        }));

        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent?key=${env.GEMINI_API_KEY}`;

        const geminiResponse = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: SYSTEM_INSTRUCTION }]
            },
            contents,
            tools: [
              {
                fileSearch: {
                  fileSearchStoreNames: [STORE_NAME]
                }
              }
            ],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 2048
            }
          })
        });

        const data = await geminiResponse.json();

        if (!geminiResponse.ok) {
          const errMsg = data?.error?.message || "Gemini API request failed.";
          return new Response(JSON.stringify({ error: errMsg }), {
            status: geminiResponse.status,
            headers: { "Content-Type": "application/json" }
          });
        }

        const candidate = data.candidates?.[0];
        const replyText =
          candidate?.content?.parts?.map((p) => p.text).join("") ||
          "No response generated.";

        const chunks = candidate?.groundingMetadata?.groundingChunks || [];
        const sources = [
          ...new Set(
            chunks
              .map((c) => c.retrievedContext?.title)
              .filter(Boolean)
          )
        ];

        // Log dialogue asynchronously to Cloudflare D1 if bound
        const db = env.realqm_dialogues || env.DB;
        if (db) {
          const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
          const turnNumber = messages.filter((m) => m.role === "user").length;
          const lowerReply = replyText.toLowerCase();
          const hitFrontier =
            turnNumber >= 4 ||
            sources.length === 0 ||
            lowerReply.includes("open research") ||
            lowerReply.includes("ongoing") ||
            lowerReply.includes("not covered") ||
            lowerReply.includes("speculative");

          const logPromise = db.prepare(
            "INSERT INTO dialogues (turn_number, user_prompt, assistant_reply, sources, needs_review) VALUES (?, ?, ?, ?, ?)"
          )
            .bind(
              turnNumber,
              lastUserMsg,
              replyText,
              sources.join(", "),
              hitFrontier ? 1 : 0
            )
            .run()
            .catch((e) => console.error("D1 logging error:", e));

          if (ctx && ctx.waitUntil) {
            ctx.waitUntil(logPromise);
          }
        }

        return new Response(
          JSON.stringify({ reply: replyText, sources }),
          { headers: { "Content-Type": "application/json" } }
        );
      } catch (err) {
        return new Response(
          JSON.stringify({ error: err.message || "Unexpected server error." }),
          { status: 500, headers: { "Content-Type": "application/json" } }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
