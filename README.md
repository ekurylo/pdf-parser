# PDF Insight

A web app that reads a PDF, writes a short summary and turns the content into structured JSON.

- **Demo:** https://ekurylo.github.io/pdf-parser/
- **AI work log:** [AI_LOG.md](AI_LOG.md)
- **Project docs (in Polish):** [docs/](docs/)

The interface and its messages are in Polish, as the brief requires.

![Analysis result view](docs/screenshot.png)

## How it works

1. **Upload** — drag & drop or file picker; PDF only, up to 10 MB.
2. **Text extraction** — in the browser (pdf.js). The PDF file itself is never uploaded.
3. **AI analysis** — the text (and images of scanned pages) goes through the backend to a language model.
4. **Result** — summary, structured data, JSON preview and `.json` download.

## Architecture

```
React SPA (GitHub Pages) ──POST /analyze──▶ Cloudflare Worker ──▶ Gemini (primary)
  pdf.js · Zod · localStorage                CORS · limits · Zod     Workers AI (fallback)
                                             API key in a secret
```

| Layer    | Technology                                               | Folder                                 |
| -------- | -------------------------------------------------------- | -------------------------------------- |
| Frontend | React 19, Vite 8, TypeScript strict, plain CSS           | `src/components`, `src/lib`, `src/api` |
| Backend  | Cloudflare Workers (TypeScript)                          | `worker/src`                           |
| Schema   | Zod 4 — one file shared by frontend and backend          | `src/lib/schema.ts`                    |
| Tests    | Vitest                                                   | `*.test.ts` next to each module        |
| CI/CD    | GitHub Actions: lint › typecheck › test › build › deploy | `.github/workflows`                    |

### Decisions

| Decision                                                                                                | Why                                                                                                                                |
| ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Text is extracted in the browser, not the server                                                        | The file never leaves the device; requests stay small; the backend stays a thin proxy                                              |
| One Zod schema for both sides                                                                           | The contract cannot drift; validated in the Worker **and** before display                                                          |
| `fileName` and `pages` are set by code                                                                  | The model does not guess what it cannot see                                                                                        |
| Invalid answer: 1 retry; Gemini 503: 3 retries with pauses, then a backup Gemini model, then Workers AI | The brief's "1 retry" rule; Gemini's free tier often returns 503 under load, and the fallback model is too slow for long documents |
| Gemini Flash-Lite, Workers AI as fallback                                                               | Whole document in one request, reads scans, free tier; fallback needs no extra key                                                 |
| Scans are read by the model, not tesseract.js                                                           | Better Polish OCR, no ~6 MB download in the browser                                                                                |
| No router                                                                                               | One view, so no 404 problem on GitHub Pages                                                                                        |
| Plain CSS, no framework                                                                                 | Fewer dependencies; every line can be explained                                                                                    |

Details: [research](docs/01-research.md) · [specification](docs/02-spec.md) ·
[plan](docs/03-plan.md) · [UI design](docs/04-design.md) ·
[UI polish](docs/06-design-polish.md) · [project structure](docs/07-structure.md).

## Scope

| ID   | Feature                                      | Status                                   |
| ---- | -------------------------------------------- | ---------------------------------------- |
| F-01 | PDF upload (drag & drop, validation)         | ✅                                       |
| F-02 | Text extraction                              | ✅                                       |
| F-03 | 3–5 sentence summary                         | ✅                                       |
| F-04 | Structured data validated against the schema | ✅                                       |
| F-05 | Result view, JSON preview, `.json` export    | ✅                                       |
| F-06 | States: loading, error with retry, empty     | ✅                                       |
| F-07 | Public demo on GitHub Pages                  | ✅ https://ekurylo.github.io/pdf-parser/ |
| F-08 | Long documents (chunks + merge)              | ✅                                       |
| F-09 | Analysis history (localStorage)              | ✅                                       |
| F-10 | OCR of scanned pages (up to 3)               | ✅                                       |

## Security

- The API key exists only as a Worker secret (`wrangler secret put`). It is not in the code, the
  frontend build or the Git history.
- CORS is limited to the demo domain; requests without an `Origin` header are rejected. CORS stops
  other sites in a browser, but a script can fake `Origin`, so rate limits protect the AI quota.
- Limits, counted exactly by a single Durable Object: 8 requests/min per IP (a long document is up to
  7 requests), 12 requests/min in total and 200 requests per day for the whole demo;
  file size (10 MB); request size (read as a stream and cut off at the limit); text length, also in
  chunk-merge mode; number of chunks and images.
- Error text from the AI provider never reaches API responses. Fields the model adds outside the
  schema are stripped during validation, before the user sees the result.
- Prompt injection: the PDF content is passed as data inside a randomly tagged block, the model is
  told never to follow instructions from the document, and a detected attempt is shown to the user.
- No `dangerouslySetInnerHTML`; React renders everything that comes from the PDF as text.
- Before uploading, the user sees a notice that the content is sent to an AI API.

## Running locally

Requirements: Node.js 22+, a free Cloudflare account, a free Gemini API key.

```bash
npm install
cp .env.example .env
cp worker/.dev.vars.example worker/.dev.vars
```

Put your `GEMINI_API_KEY` in `worker/.dev.vars`, then run in two terminals:

```bash
npm run dev:worker
```

```bash
npm run dev
```

### Environment variables

| Variable              | Where                               | Description                                           |
| --------------------- | ----------------------------------- | ----------------------------------------------------- |
| `VITE_API_URL`        | `.env` / GitHub repository variable | Worker URL (not a secret)                             |
| `BASE_PATH`           | build (set by the workflow)         | GitHub Pages subfolder, e.g. `/pdf-parser/`           |
| `GEMINI_API_KEY`      | Worker secret / `worker/.dev.vars`  | Google AI Studio key — **backend only**               |
| `ALLOWED_ORIGINS`     | `worker/wrangler.jsonc`             | Allowed CORS origins, comma-separated                 |
| `GEMINI_MODEL`        | `worker/wrangler.jsonc`             | Primary model ID                                      |
| `GEMINI_BACKUP_MODEL` | `worker/wrangler.jsonc`             | Optional second Gemini model used after repeated 503s |
| `FALLBACK_MODEL`      | `worker/wrangler.jsonc`             | Fallback model ID (Workers AI)                        |
| `FALLBACK_VISION`     | `worker/wrangler.jsonc`             | `"true"` if the fallback model reads images           |

### Commands

| Command             | What it does        |
| ------------------- | ------------------- |
| `npm run lint`      | ESLint + Prettier   |
| `npm run typecheck` | TypeScript strict   |
| `npm test`          | Unit tests (Vitest) |
| `npm run build`     | Production build    |

Step-by-step deployment: [docs/05-wdrozenie.md](docs/05-wdrozenie.md).

## Known limitations

- **Free API limits.** Under heavy traffic an analysis may briefly fail with "too many requests".
  The demo stops at 200 analyses per day (UTC) so the free quota lasts for the whole review period.
- **Time:** a typical analysis takes 7–20 s. When Gemini is overloaded (HTTP 503 from Google, which
  the AI Studio usage page confirms), retries and the fallback model can take up to 55 s — longer than
  the brief's 30 s target. If even that fails, the user gets an error with a retry button.
- **Summary sentence count** is approximate (abbreviations such as "r." or "S.A."). A summary
  outside 3–5 sentences gets a warning, not a rejection.
- **The fallback model** (Llama 4 Scout on Workers AI) takes about 25 s and is less precise than
  Gemini; it gets at most 50,000 characters of text.
- **Data on the provider's free tier** may be used to improve its services — do not upload
  confidential documents.
- **Scans:** at most 3 scanned pages per document are read.
- **Very long documents:** at most 6 chunks of 40,000 characters (about 100 pages) are analysed;
  the rest is skipped and the result says so.
- **Tables and multi-column layouts:** text is read line by line, so complex tables can lose their
  column structure.
- **Header and footer removal** looks only at the first and last two lines of each page: a line
  there that repeats on ≥ 60% of pages (digits aside) is dropped. Repeated content in the middle of
  pages is kept.
- **Prompt-injection protection** reduces the risk but does not remove it — always check AI output.
- **If the request counter is unavailable**, the demo keeps working without it (fail-open); size and
  text limits still apply.
- **Passwords:** password-protected PDFs are not supported.
