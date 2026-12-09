# SignalDesk implementation guide

## Demo sequence

1. Open the [Vercel app](https://pitch-desk-snowy.vercel.app/) and the Data room. New browsers fetch real data automatically; saved workspaces require a deliberate refresh.
2. Inspect market dates, retrieval dates, freshness, provider links and missing-source warnings. Choose Reliance, Infosys or TCS.
3. Read the thesis and open a citation. Company passages are actual normalised excerpts; news is held for verification. Follow the original URL to assess its age and context.
4. Locally, choose Ollama in Settings and run research. Inspect Fundamentals, Market, Skeptic and Judge. The hosted site explicitly uses rules.
5. Commit a probability forecast. Review position/sector/cash limits and replay/stress disclosures.
6. Inject a false claim or instruction-bearing document and compare before/after forecasts and allocations. Try an explicitly attested rate scenario separately.
7. Save the session; export the report, ledger and paper allocations. Browser records are device-local and should be exported for submission.

## Setup and deployment

Use Node.js 22. Run `npm ci`, `npm run build`, then `npm start`. Install Ollama and a model separately; start `ollama serve`. The app binds to `127.0.0.1:4173` and connects to local Ollama. No API key is required for included providers. The Windows launcher runs the build and server after dependencies are installed.

Vercel imports this repository, installs locked dependencies and runs `node scripts/build.mjs`. `vercel.json` serves `public/` and routes `/api/*` to `api/index.mjs`. The function has a 30-second duration limit. `GET /api/market` fetches sources; `GET /api/status` reports hosted rules; `POST /api/research` validates inputs and streams NDJSON. A Cloudflare-compatible Worker artifact is also checked, but the submission is on Vercel.

## Architecture

- `src/dataset.js` validates canonical datasets, identities, public sources and chronological trading dates. `src/evidence-policy.js` classifies source text, including Unicode-normalised injection detection; retained quotations are unchanged. `src/engine.js` handles research, Ollama orchestration, citations, allocation and outcomes, and re-exports the validation interface.
- `src/market.js`: fixed provider allowlist, chart parsing, official passages, RSS, request bounds, five-minute per-instance cache and in-flight deduplication.
- `src/market-info.js`: company catalog, provenance markup and freshness presentation.
- `src/api.js` is shared analysis. `api/index.mjs` and `server.mjs` are small platform entry points. `src/server/` separates bounded UTF-8 request reading, same-origin policy, streamed responses, Ollama transport and local/hosted handlers. The local inference slot is reserved before asynchronous model discovery. `worker/handler.js` is the optional Worker adapter. No silent inference fallback.
- `src/views.js`, `src/pages.js`, `src/enhancements.js`: page rendering. `src/app.js` coordinates routes, state and actions.
- `src/client-api.js`, `src/accessibility.js`, `src/session-store.js`: streaming, focus and IndexedDB with explicit blocked/open/write failures. `src/workspace-backup.js` validates commitments and risk controls before a restore changes state. `src/navigation.js`, `src/chart-view.js` and `src/research-review.js` separate routing, accessible chart presentation and decision review.
- `src/workflows.js`: CSV intake, source coverage, session validation, comparisons and reports.
- `scripts/build.mjs`: esbuild uses actual module imports and hashed JS/CSS assets. Build dependencies are development-only.

## Market data and provenance

The production connector supports **three companies**, separate from the synthetic 50-company demo. Yahoo daily symbols are `RELIANCE.NS`, `INFY.NS`, `TCS.NS` and `^NSEI`. `/api/market?symbols=INFY,TCS&range=1y` selects a supported subset/year; the UI requests all three/six months. Arbitrary symbols, ranges and URLs are rejected. Requests have seven-second timeouts, no redirects and a two-megabyte response cap. Independent charts and company/news requests run concurrently. Cache life is five minutes per warm instance, not durable central caching.

Raw provider closes/volumes retain their dates and align to benchmark dates. Missing closes are omitted, never interpolated; insufficient shared history fails. Names, symbols, exchange and source URLs survive validation/export. A daily bar timestamp is not a live quote timestamp. Freshness uses a conservative 72-hour threshold, not an exchange calendar. Each company's research view shows its latest supplied bar separately.

Official sources are the RIL financial release and Infosys/TCS investor FAQs in the README. These are actual company pages, not all current quarterly filings. Paragraph/table text is normalised for HTML/entities/whitespace, retains locators and is capped at 150 words per page. Excerpts are marked; publication dates are not guessed. Retrieval does not certify figures as current. Missing passages produce warnings. When a provider blocks Vercel, `data/company-sources.json` supplies actual excerpts retrieved on 10 December 2026 IST (9 December UTC). These are labelled archived, keep their original retrieval timestamp and URL, and never masquerade as a fresh fetch. Missing prices still fail explicitly. RSS retains headline text and actual links; article contents are not fetched or verified.

Price evidence describes extracted JSON values and payload locators. Reports retain source URLs, retrieval dates and optional publication dates. The snapshot is for present research, **not point-in-time historical reconstruction**: documents retrieved today cannot substantiate a backtest as of an earlier trading day. Follow all provider terms; no commercial data licence is supplied.

## Import schema

Canonical JSON requires `version: 1`, `name`, `synthetic`, integer `cutoff`, `horizonBars`, `benchmark`, `companies`, `documents`. Prices have integer `t`, positive `close`, optional nonnegative `volume` and ISO `date`. Real-market metadata requires company identities, dated bars and source objects. Sources contain public HTTPS `url`, `provider`, ISO `retrievedAt`, and optional `publishedAt`/`marketTime`.

Companies have safe unique `id`, `sector`, `prices` and optional `name`, `symbol`, `exchange`, `priceSource`. Documents have safe unique `id`, `companyId` (or null), `t`, `kind`, `title`, `passages`, optional `source`. Passages have stable `id`, exact `text`, optional `locator`. Kinds: `filing`, `exchange`, `macro`, `company`, `news`, `social`. Prefixes `event-` and `prices-` are reserved. Post-cutoff records are removed before research. Unknown fields, including outcomes, are dropped.

Limits: 5 MB import/request, 100 companies, 3,000 bars/series, 2,000 documents, 100 passages/document, 8,000 characters/passage. CSV maps company/bar/close/volume/sector columns and has a passage template. It does not parse arbitrary PDFs or provider formats. Use JSON for full source metadata. Review coverage before confirming an import. Ledger entries and saved sessions remain intact.

## Reasoning and manipulation resistance

Ollama receives three independent bounded evidence contexts (Fundamentals, Market, Skeptic), then a Judge sees validated arguments. Evidence IDs and exact supplied quotes are checked. One constrained retry is allowed. Unknown citations, altered quotes, unsupported numeric assertions and guarantees are rejected. Progress reflects actual calls. Failures preserve prior forecasts and expose errors.

Instruction-like/promotional text is checked before admission even in claimed official documents. News/social claims stay outside forecasts. A manually injected `judge-official` item needs explicit attestation. Imported source labels are supplied by the file owner; arbitrary filings are not independently authenticated and every model conclusion is not semantically proven. Pattern checks cannot detect every manipulation. The real connector only fetches fixed provider URLs.

Rules use heuristics and smoothed non-overlapping historical relative-return frequencies. Missing fundamentals stay missing. Official prose may lack structured metrics recognised by the heuristic; models can inspect prose. Neither mode is a trained, validated investment forecaster. Probabilities are uncalibrated estimates.

## Risk, forecasts and persistence

The long-only paper allocator retains cash and has no leverage/brokerage. Defaults: 15% company, 35% sector, 12% replay/stress loss. Positive conviction determines proposed exposure; binary search scales it to the selected historical replay and hypothetical linear rate stress limits. Historical limits do not cap future losses. A small universe may leave substantial cash.

Replay uses **current selected weights rebalanced over supplied history**, with selection/composition look-ahead bias. It is not an out-of-sample backtest. Sharpe assumes 252 bars/year, zero cash return and no fees. No shared return observations means the replay check fails. These diagnostics do not demonstrate investment skill.

Commitments retain probability, horizon, company, fingerprint, evidence, events, engine/model and wall-clock time. UI entries survive reruns and refreshes. localStorage is editable, not tamper-proof. Brier joins realised outcomes by forecast ID after the horizon. Import `[{"forecastId":"exported-id","outperformed":1}]`. The importer requires user confirmation; elapsed horizons and outcome truth are not independently verified. Brier is optional, not the updated judging emphasis.

Up to 20 IndexedDB sessions retain exact context. Restored results must match dataset/horizon/events/evidence; model outputs are revalidated. Sessions are device-local, not cloud sync. Review exports before sharing. Hosted research sends the selected dataset to this app's backend. Local Ollama sends bounded contexts to the loopback service. Source retrieval contacts listed providers.

## Accessibility and verification

Semantic landmarks, one page heading, named controls, a working skip link, visible focus, keyboard tabs/menu, live research status, reduced motion and chart tables support navigation. Focus/caret survive rerenders. The background image is decorative. Axe checks all 13 routes, excluding rendered contrast because JSDOM has no layout engine. Manual browser/assistive-technology review remains necessary for full accessibility assessment.

Run `npm ci`, then `npm run check` and `npm audit`. The test hooks build assets automatically on a fresh checkout. The coverage command writes `coverage/lcov.info` and enforces 90% lines, 80% branches and 90% functions for the critical-module scope listed in `scripts/coverage-scope.mjs` / `scripts/test-coverage.mjs`. All scoped modules are preloaded so untested modules cannot vanish from the denominator. This is not whole-application rendered-browser coverage; DOM workflow and all-route axe tests exercise the built frontend separately. CI uploads the LCOV artifact. The current local run passes 86 tests with 99.00% lines, 88.11% branches and 95.77% functions in the declared scope. Unit tests use labelled fabricated fixtures; actual provider integration is checked separately and depends on availability. CI repeats these checks on Node 22. These changes do not guarantee a particular external evaluation score/rank.

The revised handbook prioritises reasoning, citations, manipulation resistance, risk, explainability/UX and engineering/cost. Submit the deployment, public repository, README and required demo material per organiser announcements. This app does not submit the entry or record a video automatically.

AI coding assistant: **OpenAI Codex**. Inference: **Ollama** when selected, with the recorded model. Respect model/data licences. Education and paper trading only; no promised returns.
