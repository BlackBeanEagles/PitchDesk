# PitchDesk — research you can question

**[Open the live app](https://pitch-desk-snowy.vercel.app/)** · **[Read the technical guide](GUIDE.md)**

An Indian equity research workspace that turns market data and cited company material into a forecast you can inspect, challenge and record. Three analyst perspectives, a judge, a paper portfolio and a shock lab support the decision. The app does not place trades.

## The starting point

Imagine deciding whether an Indian stock might outperform the NIFTY 50. A price chart, company page and news headline are easy to find. A defensible decision is harder: sources may refer to different dates, a headline may be unverified, and a confident AI answer can hide weak evidence. Even a plausible forecast can imply uncomfortable concentration or downside risk.

PitchDesk asks five questions before a decision: **What was known? When? Which exact passages support the argument? What could overturn it? What risk would the position take?**

## The journey through PitchDesk

1. **Start with a real market snapshot.** Load daily price and volume history for Reliance, Infosys and TCS, alongside the NIFTY 50 benchmark. Trading dates, retrieval times, freshness and source links stay visible. A failed fetch shows an error and preserves the existing workspace.
2. **Inspect the evidence.** Open company passages and their original URLs. Citations preserve excerpts and retrieval dates. News headlines remain unverified claims and do not quietly become forecast evidence. Missing or archived sources are labelled.
3. **Hear separate arguments.** Fundamentals examines company evidence; Market examines price and benchmark context; Skeptic questions assumptions and downside. Judge combines admitted evidence into a probability forecast with uncertainty. Each agent has its own tab.
4. **Challenge the answer.** Research Review gathers source coverage, freshness, historical-sample limitations and risk checks. The shock lab compares the original result with an injected false claim, instruction-bearing text or explicit rate scenario. Changes in forecasts and allocations are visible.
5. **Decide with constraints.** A long-only paper portfolio applies company, sector, cash and replay/stress limits. Commit a forecast to the local ledger, save a session or export a report.

The end product is a **traceable research decision**, not a buy/sell instruction or a promise of returns.

## Try it in two minutes

Open the [live app](https://pitch-desk-snowy.vercel.app/). A new browser requests real data automatically. For an existing workspace, use **Load real Indian market data** or **Refresh market data** in the Data room. Select a company, inspect market dates and sources, run research, read each agent tab, then open Research Review and the shock comparison. [GUIDE.md](GUIDE.md) has the full demo sequence.

**The public deployment uses labelled deterministic rules.** It has no hosted language model and cannot connect to a visitor's local Ollama instance. To demonstrate model-backed agent reasoning, run PitchDesk locally with Ollama. Both modes are identified in the app and exports.

## Real data and provenance

| Evidence                 | Source                                                                                                                                                                                                                                                                                                        | How to read it                                                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Daily closes and volumes | [Yahoo Finance chart API](https://query1.finance.yahoo.com/v8/finance/chart/RELIANCE.NS?range=6mo&interval=1d): `RELIANCE.NS`, `INFY.NS`, `TCS.NS`, benchmark `^NSEI`                                                                                                                                         | A bar timestamp belongs to a provider trading day, **not** a live trade. Retrieval time is separate; data may be delayed or incomplete.                                         |
| Company material         | [Reliance results](https://www.ril.com/news-media/press-releases/financial-and-operational-performance-reliance-industries-limited-ril-2), [Infosys investor FAQ](https://www.infosys.com/investors/shareholder-services/faqs.html), [TCS investor FAQ](https://www.tcs.com/investor-relations/investor-faqs) | Actual whitespace-normalised excerpts keep a locator, URL and retrieval date. A publication date appears only if supplied. FAQ pages are company sources, not exchange filings. |
| Headlines                | [Yahoo Finance RSS](https://feeds.finance.yahoo.com/rss/2.0/headline?s=INFY.NS&region=IN&lang=en-IN)                                                                                                                                                                                                          | Supplied dates and article links are retained. Headlines are unverified and excluded from forecasts.                                                                            |

The default market window is six months; the server also accepts one year. The connector uses fixed provider URLs. It never invents missing prices, dates or passages. If a company site blocks server requests, a checked-in set of **actual excerpts captured on 10 December 2026 IST** may be displayed as an **archived** fallback with its original retrieval time. Blocked pages produce warnings; missing prices still fail. Company excerpts are capped at 150 words per page.

Optional 12-company and 50-company datasets are clearly labelled **synthetic demos**. No organiser dataset is pending. Provider reuse is subject to the [Yahoo terms](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) and [yfinance data-use notice](https://ranaroussi.github.io/yfinance/). This project supplies no commercial data licence or brokerage connection.

## What the agents can and cannot establish

In local Ollama mode, Fundamentals, Market and Skeptic receive separate bounded evidence contexts. Judge sees their validated arguments. Unknown citations, altered quotes, unsupported numeric assertions and guarantees are rejected; one constrained retry is allowed. A model failure is shown rather than silently replaced with rules.

The evidence policy screens instruction-like and promotional text, including disguised Unicode variants. News and social claims stay outside admitted evidence. The shock lab makes selected manipulations testable. These controls **cannot prove** that every misleading claim or prompt injection will be caught. Imported source labels come from the importer and are not independently authenticated.

Rules mode uses heuristics and smoothed historical relative-return frequencies. Neither mode is a trained, calibrated investment forecaster. Research Review identifies the engine, sources, archives, freshness and sample limits before commitment.

## Run the model-backed version locally

Requires Node.js 22, npm, Ollama and a locally installed model:

```sh
npm ci
npm run build
ollama pull gemma3:4b
ollama serve
```

In a second terminal:

```sh
npm start
```

Open `http://127.0.0.1:4173`, load market data, select **Ollama** in Settings and run research. The Windows shortcut `Start-SignalDesk.cmd` can start the built app after dependencies are installed. Local inference uses loopback and needs no hosted model key. Model licences and hardware requirements still apply.

## Risk and records

The paper allocator is long-only, holds cash and has no brokerage execution. Defaults are **15% per company, 35% per sector and 12% replay/stress loss**. Historical replay applies today's selected weights to past returns, creating selection and composition look-ahead bias. A linear rate shock is hypothetical. Neither measure caps future losses.

Forecast commitments record probability, horizon, evidence and time. Sessions are stored on the device; export important work. The browser ledger is editable and **not tamper-proof**. Brier and replay diagnostics are optional exploration tools, not proof of skill. Documents retrieved today cannot serve as point-in-time evidence for an earlier backtest.

## Why it fits PromptWaves

The revised handbook permits chosen live or historical Indian market sources and real company identities. The rubric emphasises **forecast/reasoning quality (20), citation accuracy (20), manipulation resistance (20), risk management (15), explainability/UX (15), and engineering/cost (10)**. PitchDesk exposes evidence, agent disagreement, manipulation checks and risk constraints for inspection. An external evaluator determines the score; the app claims no competition result.

## Engineering and verification

```sh
npm ci
npm run check
```

`npm run check` runs lint, formatting, coverage-gated tests and artifact validation. The last verified run passed **86 tests**. The declared critical-module scope reached **99.00% line, 88.11% branch and 95.77% function coverage**; this is not whole-app browser coverage. Tests cover market parsing, HTTP bounds, evidence policy, Ollama orchestration, portfolio constraints, session failures and built-DOM workflows. Automated axe checks cover all 13 routes; rendered contrast and assistive-technology behaviour need manual review. CI also audits dependencies.

Keyboard-operable agent tabs, visible focus, a skip link, progress announcements, reduced motion and chart tables support accessibility. Backend provider requests use fixed URLs with timeouts and response limits. [GUIDE.md](GUIDE.md) documents architecture, schema, deployment and detailed limitations.

---

**Built with OpenAI Codex; local research inference uses Ollama.** For education and paper trading only. Forecasts are uncertain and uncalibrated; no return is guaranteed.
