import { uiEscape } from "./views.js";
import { datasetHealth, researchReportHTML } from "./workflows.js";
const ex = uiEscape,
  ep = (n) => (Number.isFinite(n) ? `${(n * 100).toFixed(1)}%` : "—"),
  ed = (n) => `${n >= 0 ? "+" : ""}${(n * 100).toFixed(1)} pp`;
export const STAGES = [
  "Evidence",
  "Fundamentals analyst",
  "Market analyst",
  "Skeptical analyst",
  "Judge",
  "Portfolio",
];
export function progressView(activity, busy) {
  if (!activity) return "";
  return `<section class="run-activity" aria-label="Research progress"><div class="activity-heading"><div><span class="eyebrow">${activity.mode === "ollama" ? "LOCAL MODEL PIPELINE" : "RULES PIPELINE"}</span><strong>${ex(activity.companyId)} · ${busy ? "Research in progress" : activity.failed ? "Run stopped" : "Research complete"}</strong></div><span class="small muted">Company ${activity.index} / ${activity.total}</span></div><ol class="stage-list">${STAGES.map(
    (role, i) => {
      const stage = activity.stages[role],
        state = stage?.status || "queued";
      return `<li class="stage ${ex(state)}"><span class="stage-symbol">${state === "complete" ? "✓" : state === "failed" ? "!" : i + 1}</span><div><b>${ex(role.replace(" analyst", ""))}</b><small>${state === "retrying" ? `Retry ${stage.attempt} · response rejected` : ex(state)}</small></div></li>`;
    },
  ).join(
    "",
  )}</ol><p class="small muted" role="status">${ex(activity.message || "Status reflects completed work and actual model calls. No simulated progress.")}</p></section>`;
}
export function sessionsView(sessions, storageError) {
  return `<section class="session-intro panel"><div class="panel-body"><div class="eyebrow">YOUR RESEARCH LIBRARY</div><h2>A place to pick up where you left off.</h2><p class="muted">Completed runs save automatically on this browser. Restore the dataset, evidence, model conclusions and risk settings together. Forecast commitments remain in your ledger.</p><div class="session-save"><div class="field"><label for="session-name">Session name</label><input id="session-name" maxlength="100" placeholder="Quarterly review · research desk"></div><button class="button primary" data-action="save-session">Save current session</button><button class="button" data-tab="report">Create client report</button></div>${storageError ? `<div class="notice error">${ex(storageError)} Export your submission bundle to keep a copy.</div>` : ""}</div></section><div class="session-grid">${sessions.length ? sessions.map((s) => `<article class="panel session-card"><div class="panel-body"><div class="row">${s.synthetic ? '<span class="pill amber">Synthetic</span>' : '<span class="pill mint">Imported snapshot</span>'}<span class="small muted">${ex(s.companyCount)} companies</span></div><h2>${ex(s.name)}</h2><p class="small muted">${ex(new Date(s.createdAt).toLocaleString())}</p><p>${ex(s.modelCount)} local AI results · ${ex(s.eventCount)} injected items</p><p class="small mono muted">Snapshot ${ex(s.snapshot)}</p><div class="row"><button class="button primary small" data-restore-session="${ex(s.id)}">Restore session</button><button class="button small" data-export-session="${ex(s.id)}">Export session</button></div></div></article>`).join("") : '<div class="empty">Your first saved session will appear here. Run research or save the current desk to begin.</div>'}</div><p class="small muted">Up to 20 recent sessions are retained in IndexedDB on this browser and device. This is not cloud sync. Export a session to move it between devices.</p><section class="panel"><div class="panel-body"><label for="session-file">Import an exported research session (up to 15 MB)</label><input id="session-file" type="file" accept=".json,application/json"><p class="small muted">Imported sessions are validated and added to the library. Your current desk changes only when you restore one.</p></div></section>`;
}
export function dataDeskView(d, pending, csv, reviewError) {
  const health = datasetHealth(pending || d),
    show = pending || d;
  const columns = (key, label, required = false) =>
    `<div class="field"><label for="map-${key}">${label}</label><select id="map-${key}" data-csv-map="${key}">${!required ? '<option value="">Not supplied</option>' : ""}${csv?.headers.map((h) => `<option value="${ex(h)}" ${csv.mapping[key] === h ? "selected" : ""}>${ex(h)}</option>`).join("") || ""}</select></div>`;
  return `<div class="notice info">The revised handbook permits real Indian data from chosen providers. Connect Yahoo Finance daily history and official company sources above, or use clearly labelled synthetic demos. Imported files stay on this device’s browser; research is sent only to this app’s backend when you run it.</div><div class="two-col data-intake"><section class="panel"><div class="panel-header"><h2>Bring your research snapshot</h2><span class="pill">STEP 1 · SELECT</span></div><div class="panel-body form-stack"><p class="muted">Review a canonical JSON file, or map a price CSV and attach exact source passages. Nothing replaces your workspace until you confirm the review.</p><div class="field"><label for="dataset-file">Dataset JSON · up to 5 MB</label><input id="dataset-file" type="file" accept=".json,application/json"></div><div class="intake-divider">Or prepare CSV files</div><div class="field"><label for="prices-csv">Prices CSV · company and benchmark rows</label><input id="prices-csv" type="file" accept=".csv,text/csv"></div><div class="field"><label for="documents-csv">Documents CSV · exact passage text (optional)</label><input id="documents-csv" type="file" accept=".csv,text/csv"></div>${csv?.documentsName ? `<p class="small muted">Passage file loaded: ${ex(csv.documentsName)}</p>` : ""}<p class="small muted">Use BENCHMARK as the company code for benchmark prices. Integer bar IDs must share a common timeline. Real-source imports can retain company identities and actual market dates. Documents CSV uses the supplied template.</p><div class="row"><button class="button small" data-action="prices-template">Price template</button><button class="button small" data-action="documents-template">Passage template</button><button class="button small" data-action="full-sample-download">50-company demo JSON</button></div>${csv ? `<div class="mapping-fields"><h3>Map your price columns</h3><div class="controls-grid">${columns("company", "Company code", true)}${columns("time", "Integer bar ID", true)}${columns("close", "Close price", true)}${columns("volume", "Volume")}${columns("sector", "Sector")}</div><div class="field"><label for="data-name">Snapshot name</label><input id="data-name" value="${ex(csv.name)}" maxlength="120"></div><div class="controls-grid"><div class="field"><label for="data-cutoff">Last included bar</label><input id="data-cutoff" type="number" min="1" value="${ex(csv.cutoff)}"></div><div class="field"><label for="data-horizon">Forecast horizon (bars)</label><input id="data-horizon" type="number" min="1" max="60" value="${ex(csv.horizonBars)}"></div></div><label class="checkbox"><input id="data-synthetic" type="checkbox" ${csv.synthetic ? "checked" : ""}>These files are synthetic demonstration data</label><button class="button primary" data-action="review-csv">Validate & review CSV</button></div>` : ""}<div class="intake-divider">Explore with sample data</div><div class="row"><button class="button" data-action="review-demo">Review 50-company demo</button><button class="button subtle" data-action="dataset-download">Export active dataset</button></div>${reviewError ? `<div class="notice error" role="alert">${ex(reviewError)}</div>` : ""}</div></section><section class="panel"><div class="panel-header"><h2>${pending ? "Import review" : "Active dataset health"}</h2><span class="pill ${pending ? "amber" : ""}">${pending ? "STEP 2 · REVIEW" : "CURRENT SNAPSHOT"}</span></div><div class="panel-body"><h3>${ex(show.name)}</h3><p class="muted">${show.synthetic ? "Synthetic demo" : show.market ? "Real NSE daily data · original source links retained" : "Imported · provenance supplied by file owner"} · T${show.cutoff} · ${show.horizonBars}-bar horizon</p><div class="data-health-grid">${[
    ["Companies", show.companies.length],
    ["Source passages", health.passages],
    ["Post-cutoff excluded", show.excluded],
    ["Quarantined docs", health.quarantined],
  ]
    .map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`)
    .join(
      "",
    )}</div><div class="health-check"><b>${health.missingPrimary ? "Review coverage" : "Primary source coverage"}</b><p>${health.missingPrimary} companies have no admitted company-specific primary source. ${health.shortHistory} have too few aligned bars for a complete historical window. Missing fundamentals remain missing; nothing is invented.</p></div><p class="small muted">Price values, unique codes, duplicate bars, document scope, passage IDs and source classes are validated. Future records are excluded; outcomes and unknown fields are dropped. Source-class labels are not independently verified.</p>${pending ? `<div class="row" style="margin-top:20px"><button class="button primary" data-action="confirm-dataset">Use reviewed dataset</button><button class="button" data-action="cancel-dataset">Discard preview</button></div><p class="small muted">Replaces the active dataset and injected feed, and resets research to rules. Saved sessions and forecast commitments are preserved.</p>` : ""}<details><summary>Inspect company coverage</summary><div class="table-scroll"><table class="data-table"><thead><tr><th>Company</th><th>Aligned bars</th><th>Documents</th><th>Admitted primary</th></tr></thead><tbody>${health.coverage.map((c) => `<tr><td>${ex(c.id)}</td><td>${c.aligned}</td><td>${c.documents}</td><td>${c.primary}</td></tr>`).join("")}</tbody></table></div></details></div></section></div><section class="panel"><div class="panel-body"><h2>Supported market sources</h2><p class="muted">The connector currently supports Reliance, Infosys and TCS, with NIFTY 50 as the benchmark. Daily data is fetched on demand and may be delayed; it is not a streaming tick feed. JSON follows the canonical schema; CSV columns can be mapped above. PDFs need exact text passages transcribed or extracted into the passage template with their source and page IDs. This app does not automatically extract PDFs. Keep realised forecast outcomes separate from research inputs; evaluate them only after the forecast horizon elapses.</p><p class="small muted">Prices: Yahoo Finance chart API. Company passages: ril.com, infosys.com and tcs.com. RSS headlines are held as unverified claims, not admitted facts. Provider failures are shown explicitly. Follow provider terms; Yahoo data is intended for personal research use.</p></div></section>`;
}
export function comparisonView(items, activeId = "") {
  const c = items.find((x) => x.id === activeId) || items[0];
  if (!c)
    return `<section class="panel"><div class="empty"><h2>See what changed, and why.</h2><p>Add a feed item in the Flight Simulator and complete its rerun to record a before-and-after comparison.</p><button class="button primary" data-tab="portfolio">Open shock controls</button></div></section>`;
  const forecastRow = (x) =>
    `<tr><td>${ex(x.id)}${x.engineChanged ? "<br><small>Engine changed</small>" : ""}${x.addedEvidence.length ? `<br><small>${x.addedEvidence.length} new evidence passages</small>` : ""}</td><td>${ep(x.before)}</td><td>${ep(x.after)}</td><td>${ed(x.delta)}</td></tr>`;
  const changed = c.forecasts.filter(
    (x) =>
      Math.abs(x.delta) > 1e-9 || x.engineChanged || x.addedEvidence.length,
  );
  return `<section class="panel"><div class="panel-body"><div class="field comparison-picker"><label for="comparison-select">Completed shock rerun</label><select id="comparison-select">${items.map((x) => `<option value="${ex(x.id)}" ${x.id === c.id ? "selected" : ""}>${ex(x.item.title)} · ${ex(new Date(x.createdAt).toLocaleString())}</option>`).join("")}</select></div><div class="row"><span class="pill ${c.assessment.status === "admitted" ? "mint" : "amber"}">${ex(c.assessment.status)}</span><span class="small muted">${ex(new Date(c.createdAt).toLocaleString())}</span></div><h2>${ex(c.item.title)}</h2><p class="muted">${ex(c.assessment.reason)}</p><p class="small mono muted">Snapshot ${ex(c.snapshot)} · completed shock rerun · ${items.length} saved comparisons</p>${c.forecasts.some((x) => x.engineChanged) ? '<div class="notice info">The research engine or model changed during this rerun. Differences cannot be attributed solely to the new item.</div>' : ""}<div class="comparison-metrics">${[
    ["Cash reserve", c.before.cash, c.after.cash],
    ["Replay drawdown", c.before.stats.maxDrawdown, c.after.stats.maxDrawdown],
    ["Rate scenario impact", c.before.stress, c.after.stress],
  ]
    .map(
      ([name, a, b]) =>
        `<div><span>${name}</span><strong>${ep(a)} <small>to</small> ${ep(b)}</strong><small>${ed(b - a)}</small></div>`,
    )
    .join(
      "",
    )}</div></div></section><div class="two-col"><section class="panel"><div class="panel-header"><h2>Forecast changes</h2></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Company</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>${changed.map(forecastRow).join("") || `<tr><td colspan="4">No forecasts changed across ${c.forecasts.length} companies.</td></tr>`}</tbody></table></div><details class="comparison-audit"><summary>Inspect all ${c.forecasts.length} company forecasts</summary><div class="table-scroll"><table class="data-table"><thead><tr><th>Company</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>${c.forecasts.map(forecastRow).join("")}</tbody></table></div></details></section><section class="panel"><div class="panel-header"><h2>Allocation changes</h2></div><div class="table-scroll"><table class="data-table"><thead><tr><th>Company</th><th>Before</th><th>After</th><th>Change</th></tr></thead><tbody>${c.holdings.map((x) => `<tr><td>${ex(x.id)}</td><td>${ep(x.before)}</td><td>${ep(x.after)}</td><td>${ed(x.delta)}</td></tr>`).join("")}<tr><td>Cash</td><td>${ep(c.before.cash)}</td><td>${ep(c.after.cash)}</td><td>${ed(c.after.cash - c.before.cash)}</td></tr></tbody></table></div></section></div><section class="panel"><div class="panel-body"><h2>Decision context</h2><blockquote>${ex(c.item.text)}</blockquote><p class="muted">Changes reflect the rerun and current allocation constraints. Held claims do not enter factual evidence. Rules and model forecasts are uncalibrated; hypothetical stress is not a forecast of realised losses.</p><button class="button" data-action="export-comparisons">Export comparison history</button></div></section>`;
}
export const TOUR_STEPS = [
  {
    title: "Start with dated market data",
    text: "Visit the Data room to fetch real NSE daily prices and official company passages. Inspect the market date, retrieval time and source coverage. Synthetic demos remain clearly labelled.",
    tab: "data",
    cta: "Inspect the dataset",
  },
  {
    title: "Follow the evidence",
    text: "Choose a company. Open a source chip to read the exact passage behind its thesis. Charts show dated price history and a benchmark on the same trading dates.",
    tab: "research",
    cta: "Open the research desk",
  },
  {
    title: "Hear all four perspectives",
    text: "Switch between Fundamentals, Market, Skeptic and Judge. Local Ollama runs three analyst calls and a judge; the hosted demo is explicitly labelled rules.",
    tab: "court",
    cta: "Inspect the agent desk",
  },
  {
    title: "Test a market shock",
    text: "Open the control room and select a rate scenario, false claim or poisoned document. Review the text and provenance before submitting. Completed reruns appear in Comparisons.",
    tab: "portfolio",
    cta: "Open shock controls",
  },
  {
    title: "Keep and share the work",
    text: "Save a named session to retain this exact dataset and research. Create a client brief with arguments, allocations, exact passages and limitations. Print the report or download its standalone HTML.",
    tab: "report",
    cta: "Create a research brief",
  },
];
export function tourView(index) {
  const s = TOUR_STEPS[index];
  return `<section class="tour-shell"><div class="eyebrow">THE SIGNALDESK WALKTHROUGH</div><h2>From source to considered decision.</h2><p class="muted">Five short stops. Use the live workspace at your own pace; the tour does not submit shocks, change datasets or commit forecasts.</p><div class="tour-layout"><ol class="tour-steps">${TOUR_STEPS.map((x, i) => `<li><button data-tour-step="${i}" class="${index === i ? "active" : ""}" ${index === i ? 'aria-current="step"' : ""}><span>${i < index ? "✓" : i + 1}</span>${x.title}</button></li>`).join("")}</ol><article class="panel"><div class="panel-body"><span class="pill mint">STEP ${index + 1} / 5</span><h2>${s.title}</h2><p>${s.text}</p><div class="row"><button class="button primary" data-tour-open="${index}">${s.cta}</button>${index < 4 ? `<button class="button" data-tour-step="${index + 1}">Next step</button>` : '<button class="button" data-action="finish-tour">Finish walkthrough</button>'}</div><p class="small muted">Your work stays in place when you navigate. Return to Guided tour from the sidebar.</p></div></article></div></section>`;
}
export function reportView(s) {
  const html = researchReportHTML(s);
  return `<div class="report-toolbar"><div><span class="eyebrow">READY TO PRESENT</span><h2>Your research, clearly explained.</h2><p class="muted">A self-contained brief with exact sources and visible limitations.</p></div><div class="row"><button class="button primary" data-action="download-report">Download report HTML</button><button class="button" data-action="print-report">Print / save as PDF</button><button class="button" data-action="save-session">Save session</button></div></div><div class="report-paper">${html.split("<main>")[1].split("</main>")[0].replace("<h1>", "<h2>").replace("</h1>", "</h2>")}</div>`;
}
