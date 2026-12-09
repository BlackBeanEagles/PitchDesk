# SignalDesk / PitchDesk

Evidence-backed Indian equity research, three analyst perspectives and a judge, a forecast ledger, paper portfolio controls and shock comparisons.

**Submission deployment:** [pitch-desk-snowy.vercel.app](https://pitch-desk-snowy.vercel.app/) · [Repository](https://github.com/BlackBeanEagles/PitchDesk)

## Real market data

The app fetches real **RELIANCE.NS, INFY.NS and TCS.NS** daily history with **NIFTY 50 (`^NSEI`)** as its benchmark. New browsers request real data automatically. Existing workspaces are preserved: use **Load real Indian market data** or **Refresh market data** in the Data room. A failed fetch shows an error and preserves existing data. Synthetic 12/50-company datasets remain explicitly labelled optional demos.

- **Prices:** [Yahoo Finance chart API](https://query1.finance.yahoo.com/v8/finance/chart/RELIANCE.NS?range=6mo&interval=1d). Six months by default; the server also permits one year. Raw daily closes and volumes, actual trading dates, retrieval time, source URLs and freshness labels are retained. Daily timestamps identify provider bars, not a live trade. Data may be delayed or incomplete.
- **Company passages:** [Reliance financial results](https://www.ril.com/news-media/press-releases/financial-and-operational-performance-reliance-industries-limited-ril-2), [Infosys investor FAQ](https://www.infosys.com/investors/shareholder-services/faqs.html), [TCS investor FAQ](https://www.tcs.com/investor-relations/investor-faqs). The connector extracts actual, whitespace-normalised paragraphs/table rows with locators, URLs and retrieval times. FAQ pages are labelled company sources, not exchange filings. Publication dates appear only when supplied; an old result does not become current because it was retrieved today.
- **News:** [Yahoo Finance RSS](https://feeds.finance.yahoo.com/rss/2.0/headline?s=INFY.NS&region=IN&lang=en-IN). Only actual feed headlines, links and supplied publication dates are retained. Headlines are held as unverified claims and do not influence forecasts.

Source dialogs, agent citations and downloadable reports expose retained passages and provenance. Price evidence is explicitly described as values extracted from the linked JSON payload. Blocked company pages generate visible warnings. A checked-in copy of actual excerpts captured on 10 December 2026 IST (9 December UTC) is used when available, explicitly labelled archived with its original retrieval time; nothing is invented to replace a source. Company-page excerpts are capped at 150 words per page.

Respect provider terms and applicable permissions. Yahoo data access is intended for personal research; this project grants no redistribution or commercial data rights. See [Yahoo terms](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) and [yfinance's data-use notice](https://ranaroussi.github.io/yfinance/). No paid feed, brokerage execution or API key is included.

## Run locally with Ollama

Requires Node.js 22, npm and an installed Ollama model.

```sh
npm ci
npm run build
ollama pull gemma3:4b
ollama serve
```

In another terminal:

```sh
npm start
```

Open `http://127.0.0.1:4173`, fetch market data, choose **Ollama** in Settings and run research. Three separate analyst calls run before the judge. Invalid citations and unavailable inference fail explicitly. Model licences and hardware requirements apply. `Start-SignalDesk.cmd` is a Windows shortcut after dependencies are installed.

The Vercel deployment uses **labelled deterministic rules**, with no hosted LLM or connection to a visitor's local Ollama. This distinction is visible in the app and reports. Local Ollama is the model-backed demonstration; the public site demonstrates data, workflow and controls.

## Handbook alignment

Updated rules permit a chosen live or historical Indian market source. This implementation uses fetched daily history; no organiser dataset is pending. The rubric emphasises forecast/reasoning quality (20), citation accuracy (20), manipulation resistance (20), risk management (15), explainability/UX (15), and engineering/cost (10).

Fundamentals, Market and Skeptic agents expose separate reasoning; the Judge combines admitted evidence with uncertainty. Probability forecasts, source inspection, injection/rumour rejection, position/sector/cash controls and shock comparisons remain central. Brier scores and historical replay are optional diagnostics, not claimed competition scoring targets or evidence of investment skill.

## Quality and verification

```sh
npm ci
npm run check
```

`npm test` builds the frontend automatically, including on a fresh checkout. `npm run check` runs lint, formatting, the coverage-gated suite and deployment-artifact validation. `npm run test:coverage` writes `coverage/lcov.info`; CI publishes it as an artifact and enforces 90% lines, 80% branches and 90% functions across the declared critical modules. Verified locally: **86 passing tests, 99.00% line coverage, 88.11% branch coverage and 95.77% function coverage** in that scope. The scope includes validation, evidence policy, research, market ingestion, HTTP adapters, streaming, session storage, backups, navigation, chart rendering and research review. It is not a claim of whole-application/browser rendering coverage.

Tests cover actual loopback HTTP requests and concurrent inference, split UTF-8 bodies, request bounds, IndexedDB persistence/failures, complete browser workflows, fresh market loading, malformed imports, preserved commitments, and cutoff leakage, malicious source text, citation validation, independent model contexts, portfolio constraints, session restoration, streaming, real-data parsing, provider failures and keyboard focus. Automated axe checks inspect all 13 page routes for names, landmarks and semantics. JSDOM cannot assess rendered contrast/layout; manual browser review is also required. Automated checks do not establish full WCAG conformance.

The research review panel puts engine mode, source links/archives, freshness, historical sample limitations and paper risk checks together before commitment.

The frontend provides labelled controls, keyboard agent tabs, visible focus, a working skip link, persistent progress announcements, reduced-motion support and table alternatives for charts. Source modules are bundled with esbuild into hashed JS/CSS assets. No runtime dependency ships to the browser. The script CSP permits same-origin scripts only; backend provider URLs are fixed, with timeouts and response limits. CI repeats lint, formatting, build, coverage-gated tests, artifact validation and dependency auditing. Backend HTTP policy and Ollama transport are separate modules; validation, evidence policy, navigation, chart presentation and workspace backup validation have independent boundaries.

See [GUIDE.md](GUIDE.md) for architecture, schema, deployment and limitations. AI coding assistant: **OpenAI Codex**. Research inference: **Ollama** when enabled. Education and paper trading only; forecasts are uncertain and uncalibrated, with no promised returns.
