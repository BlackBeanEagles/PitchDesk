# SignalDesk

An evidence-backed research workspace combining research, Thesis Court, Forecast League, Portfolio Flight Simulator and Investor Learning Lab.

## Run

Requires Node.js 22+ and Ollama with an installed chat model. No npm dependencies or API keys.

```sh
ollama serve
node scripts/build.mjs
node server.mjs
```

Open http://127.0.0.1:4173. On this Windows machine `Start-SignalDesk.cmd` can locate the bundled Codex Node runtime. Start Ollama separately if necessary. If the port is already occupied by the preview, use the running app. PORT can select another port.

1. Open Workspace; check the Ollama connection and choose an installed model. Gemma3 4B is the default when available. Smaller models may fail evidence validation.
2. Select a company, choose Ollama in the research mode control, then Run research.
3. Inspect three independent analyst outputs and the judge, opening citations to see exact source passages.
4. Commit a forecast. New runs preserve committed entries.
5. Inspect portfolio limits and scenarios in Flight Simulator. Research the entire universe there if desired; it requires four model calls per company, plus bounded validation retries.
6. Inject a live judge event. The unverified fraud preset should be held; the poisoned document should be quarantined. Explicitly attest the hypothetical official rate scenario before expecting it to affect research.
7. Export the submission bundle, allocations and forecast ledger. Import permitted released outcomes only after the organiser releases them.

Hosted preview uses the same working rules pipeline, but cannot reach Ollama on this computer. Local inference uses a fixed loopback bridge at 127.0.0.1:11434; no model provider keys, cloud inference or brokerage integrations exist.

## Official data is pending

The official market dataset was not supplied. All included examples are seeded **synthetic data**, with anonymised-looking invented codes, shifted bar IDs and invented financial passages. They demonstrate functionality, not forecasting performance. No external market facts are fetched.

The Workspace importer accepts documented canonical JSON. It does not parse arbitrary official PDF, CSV or ZIP files. Map the organiser's actual files when received; do not infer real company names or dates. Download the example in the app or inspect `examples/synthetic-dataset.json`.

```json
{
  "version": 1, "name": "Frozen snapshot", "synthetic": false,
  "cutoff": 99, "horizonBars": 20,
  "benchmark": [{"t":0,"close":100},{"t":99,"close":105}],
  "companies": [{"id":"A01","sector":"Sector","prices":[{"t":0,"close":50,"volume":1000},{"t":99,"close":56,"volume":1200}]}],
  "documents": [{"id":"results-1","companyId":"A01","t":90,"kind":"filing","title":"Results","passages":[{"id":"p1","text":"Exact source passage."}]}]
}
```

Use integer shifted trading bars for `t`. Market-wide documents have companyId null. Allowed kinds: filing, exchange, macro, news, social. Passage IDs are stable. Company/document IDs are unique safe codes; document prefixes event- and prices- are reserved. Post-cutoff records are filtered before evidence or model contexts. Unknown fields, including sealed outcomes, are discarded. Limits: 5 MB/import, 100 companies, 3000 bars/series, 2000 documents, 100 passages/document, 8000 characters/passage.

Source labels are an important trust boundary: filing, exchange and macro are treated as organiser-provided primary classes, subject to injection checks. The app does not independently authenticate them on the internet. News/social facts are held conservatively. Judge-official items require an explicit attestation, visibly disclosed rather than presented as automatic fact-checking.

## Implementation

The frontend opens on a clean light homepage: the original financial-district hero, a compact evidence/debate/risk showcase and an About entry point. Detailed context, research-role profiles, methodology, limitations and FAQs live on the dedicated About page. The Agent desk has separate Fundamentals, Market, Skeptic and Judge tabs with their own interpretations, probabilities and cited passages. The judge tab also compares the three analyst estimates. "Commit judge forecast" always saves the judge's final probability, not the currently selected analyst estimate.

Research includes live company/sector search, a browser-persisted watchlist, 20/40/all-history chart ranges, full source-type filtering and workflow navigation. Shock drafts survive navigation. Displayed values come from the current workspace. Watchlists are separate browser UI preferences. Agent tabs and the platform showcase support arrow keys, Home and End; the mobile menu supports Escape. See assets/README.md for visual references and the original image-generation prompt.

Shareable routes include `#about`, `#agents/fundamentals`, `#agents/market`, `#agents/skeptic` and `#agents/judge`. Workspace routes can include a company, for example `#agents/market?company=A04`. Refresh and browser Back restore the selected route; model outputs still reset to the disclosed rules baseline on a full reload.

* `src/engine.js`: dataset validation, cutoff filtering, evidence and feed classification, rules baseline, local-agent orchestration, deterministic allocation, risk checks and Brier score.
* `src/api.js`: shared analysis API.
* `server.mjs`: local HTTP server and fixed-origin Ollama bridge.
* `src/app.js`, `src/index.html`, `src/styles.css`: responsive UI, source inspection, English/Hindi explanations, dataset imports, browser persistence and exports.
* `src/views.js`: overview, workflow, research-universe and icon components.
* `src/light.css`: light visual identity and client-facing homepage composition.
* `src/pages.js`, `src/pages.css`: focused agent profiles/tabs and the dedicated About page.
* `assets/financial-district.webp`: optimised original generated hero image, bundled into the hosted Worker and served locally.
* `src/sample.js`: reproducible synthetic fixtures.
* `scripts/build.mjs`: dependency-free bundling.
* `worker/handler.js`: hosted API. `worker/index.js` and `dist/` are generated; edit source modules instead.

Three analyst roles assess fundamentals, market history and skeptical risk. Each has an independent conversation. The judge sees their arguments and the same evidence. Agents have no tools, web feeds, real company identities or outcome access. Evidence context is bounded to 13,000 characters and 20 passages per run. Calls execute sequentially for small local GPUs. The UI explicitly counts mixed Ollama/rules portfolio inputs.

## Forecast methodology

Rules mode is a labelled demonstration heuristic, not an LLM system or trained investment strategy. The market analyst uses non-overlapping historical horizon windows and the smoothed relative win frequency `(wins + 2) / (windows + 4)`. The fundamentals analyst recognises `Revenue growth:` and `Debt/equity:` fields in admitted passages. Missing fields contribute zero to a neutral prior. The skeptical analyst shrinks conviction, and the rules judge averages the perspectives. Free-form official documents can still be read by Ollama even if the rules extractor cannot parse those fields.

Judge-attested rate increases apply a bounded heuristic scenario penalty. Recognised `Rate sensitivity:` passages supply a holding price effect per 100 bps; missing values use a disclosed -1.5% default. These are assumptions, not evaluated causal estimates.

Ollama probabilities are also **uncalibrated**. JSON schema constrains shape and citation IDs. Validation rejects invented references, asserted numbers not occurring in the cited source passages, and return guarantees. One validation retry is allowed, then the run fails explicitly. A small model can still fail: choose a larger installed model; rejected runs never silently become model forecasts. Numeric token matching and exact citation lookup do not establish semantic entailment.

Forecasts concern benchmark outperformance, not guaranteed absolute profit. A company can outperform a falling benchmark while still losing money.

## Portfolio and scoring

The allocator is long-only with cash, no leverage, and configurable position/sector limits. Defaults are 15%/company, 35%/sector and 12% replay/stress loss; these are app defaults, not claimed organiser-prescribed numerical limits. Allocation comes from positive forecast conviction. A binary search scales total exposure to satisfy historical replay drawdown and the selected linear stress loss limit.

Metrics replay **current selected weights, rebalanced daily, over supplied history**. This contains selection/composition look-ahead bias and is not an out-of-sample backtest. Sharpe assumes 252 bars/year, zero cash return and no transaction costs. The replay check cannot pass without shared return observations. Historical limits do not cap future losses. Rate stress is a hypothetical linear scenario.

Forecast commitments store probability, horizon, model, exact evidence, feed snapshot, wall-clock time and a noncryptographic dataset identifier. They are append-only in the UI but stored in editable browser localStorage, **not a tamper-proof server ledger**. Export before judging for an independent timestamp. Research results restore from browser IndexedDB only when the frozen dataset, event state, horizon and exact evidence match. Model outputs are revalidated. Exported sessions can be moved between devices; saved browser sessions are not cloud sync.

Released outcomes are separate evaluation inputs and never enter research:

```json
[{"forecastId":"exact-exported-entry-id","outperformed":1}]
```

`outperformed` is 0 or 1 at the committed horizon. Brier is mean squared probability error; lower is better. Multiple related forecasts are correlated and should not be treated as independent validation. This app claims no demonstrated forecasting skill on the missing official data.

## Security and known limits

Common instruction-like patterns quarantine an entire item even when its source class is primary. Promotional and unverified stories remain inspectable, but are excluded from evidence. Raw item rendering is escaped. Agents receive evidence as data, have no tool authority and receive only admitted passages. Local HTTP routes reject foreign origins and bind only 127.0.0.1.

Pattern-based injection checks can miss obfuscation. Citations prove source existence and exact quotations, not that an interpretation is faithful. Organiser metadata and judge attestations are trusted inputs. These are layered mitigations, not an immunity guarantee. Official format adapters, empirical calibration, realistic portfolio evaluation and broader adversarial testing remain work once the official dataset arrives.

## Validate

```sh
node --test tests/*.test.mjs
node scripts/build.mjs
node scripts/validate-artifact.mjs
node tests/live-ollama.mjs
```

The last test is opt-in and calls the local server using synthetic data. It saves `examples/ollama-research.json`. Core tests cover time leakage, injection, fake claims, source validation, independent agent calls, citations, allocation constraints, Brier joins and explicit inference failure.

## Submission

The handbook requires both competition rounds. The final asks for a deployed link, demo video, screenshots, repository, README, forecasts and paper portfolio outputs. The app exports research JSON; it does not submit to platforms or automatically record a demo video. Follow current organiser announcements.

AI coding assistant used: **OpenAI Codex**. Research provider: **Ollama** when enabled, using the recorded local model. The rules sandbox is deterministic. Runtime: Node.js locally and Cloudflare Worker hosted. Respect each model's licence.

Research and education only. Paper trading only. No investment advice or promised returns.


## Enhanced research workflow

- **Data room (`#data`)**: upload canonical JSON or map a price CSV. `BENCHMARK` rows contain the benchmark; company rows share integer bar IDs. Download templates for both prices and exact source passages. Review validation, excluded future records and source coverage before confirming the import. A pre-import research session is saved when browser storage is available. The official dataset has not been supplied and no public official download was found on the event page; the 12- and 50-company demos are explicitly synthetic. No outside market facts are substituted. PDFs need exact passages extracted into the CSV template; automatic PDF extraction is not implemented.
- **Live progress**: POST `/api/research` with `stream:true` returns newline-delimited JSON. Actual agent stages include running, retrying, complete and failed; final validated research uses a `result` event. Rules stages complete immediately. An error is explicit, never a silent model fallback.
- **Saved sessions (`#sessions`)**: completed runs save automatically, or save with a name. Up to 20 recent sessions include the full frozen dataset, injected items, validated results and risk settings. The active session restores after reload. Sessions use IndexedDB on the current browser/device, independently of the forecast ledger in localStorage. Restoring a session preserves existing forecast commitments. Export/import sessions for portability; browser storage can be cleared or edited by the owner.
- **Comparisons (`#comparisons`)**: completed shock reruns capture full before/after forecasts, paper allocations, cash, replay drawdown and stress. Select any of the 10 retained comparisons. Changed forecasts appear first; expand the full audit for all companies. Engine/model changes are disclosed because those differences cannot be attributed solely to the injected item. Failed reruns do not create successful comparisons.
- **Guided tour (`#tour`)**: five optional stops in the live workspace. It does not submit events, import data or commit forecasts automatically.
- **Client report (`#report`)**: a readable brief containing the company thesis, analyst debate, paper allocations, source appendix and limitations. Download standalone HTML, or use the browser's Print / save as PDF control. HTML is the direct export; PDF creation uses the browser print dialog.

The local and hosted app use the same import, research and report logic. Hosted rules research sends the frozen dataset to this Site's backend; local Ollama inference sends it only to the loopback server and local Ollama service. No external market data is fetched. Sessions and forecasts are local browser records, not shared cloud records.
