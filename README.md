# JL on RealQM — Grounded Physics Dialogue Terminal

Live terminal: **[https://ai.readingfeynman.org](https://ai.readingfeynman.org)**  
Companion blog: **[https://readingfeynman.org](https://readingfeynman.org)**

**JL on RealQM** is a stateless, Retrieval-Augmented Generation (RAG) research assistant built to engage physicists, mathematicians, and curious readers in rigorous, visualizable (3+1)D dialogue around the **Realist Quantum Mechanics (RealQM)** framework developed by Jean Louis Van Belle.

Rather than defaulting to textbook Copenhagen or QFT consensus, the agent answers strictly from an indexed corpus of core RealQM manuscripts—citing its exact source papers and explicitly separating established geometric derivations from open self-field questions and speculative hypotheses.

---

## System Architecture

The application uses a **serverless, stateless micro-architecture** with zero continuously running virtual servers and near-zero operational overhead:

```text
[Visitor Browser] ──(HTTPS: ai.readingfeynman.org)──► [Cloudflare Edge Network]
                                                             │
                        ┌────────────────────────────────────┴────────────────────────────────────┐
                        ▼ (GET /)                                                                 ▼ (POST /api/chat)
          [Static Assets: public/index.html]                                       [Edge Worker: functions/api/chat.js]
          • Renders chat UI & starter prompts                                      • Injects secret GEMINI_API_KEY
          • Formats Markdown (Marked.js)                                           • Attaches Master System Prompt
          • Typesets LaTeX math (KaTeX)                                            • Queries Gemini API + File Search
                                                                                                  │
                                                                       ┌──────────────────────────┴──────────────────────────┐
                                                                       ▼ (Async background write)                            ▼ (API Call)
                                                       [Cloudflare D1 SQLite Database]                       [Google AI Studio / Gemini Cloud]
                                                       • Table: realqm-dialogues                             • Model: gemini-3.5-flash-lite
                                                       • Logs prompts, replies & flags                       • Vector Store: 5 RealQM PDFs

For more details: see the companion paper on ResearchGate: https://www.researchgate.net/publication/418875249_Grounding_Large_Language_Models_in_Independent_Research 
