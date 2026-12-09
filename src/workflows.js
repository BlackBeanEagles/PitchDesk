import { sourceMarkup, marketDate } from "./market-info.js";
import {
  validateDataset,
  normaliseEvents,
  baselineResearch,
  checkAgentOutput,
  portfolioFor,
  DEFAULT_LIMITS,
  fingerprint,
  DISCLAIMER,
  classifyItem,
} from "./engine.js";

// Quoted CSV, escaped quotes, BOM, CRLF and embedded newlines; never evaluates cells.
export function parseCSV(input) {
  const s = input.replace(/^\uFEFF/, "");
  let rows = [],
    row = [],
    cell = "",
    quoted = false,
    closed = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else cell += c;
    } else if (c === '"') {
      if (cell || closed) throw new Error("Unexpected quote in CSV.");
      quoted = true;
    } else if (c === "," || c === "\n" || c === "\r") {
      row.push(cell);
      cell = "";
      closed = false;
      if (c !== ",") {
        if (c === "\r" && s[i + 1] === "\n") i++;
        if (row.some((v) => v !== "")) rows.push(row);
        row = [];
      }
    } else {
      if (closed) throw new Error("Unexpected text after a CSV quote.");
      cell += c;
    }
  }
  if (quoted) throw new Error("Unclosed quote in CSV.");
  row.push(cell);
  if (row.some((v) => v !== "")) rows.push(row);
  if (rows.length < 2) throw new Error("CSV needs a header and data rows.");
  const headers = rows.shift().map((h) => h.trim());
  if (headers.some((h) => !h) || new Set(headers).size !== headers.length)
    throw new Error("CSV headers must be nonempty and unique.");
  if (rows.some((r) => r.length !== headers.length))
    throw new Error("CSV row lengths do not match the header.");
  return {
    headers,
    rows: rows.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i]]))),
  };
}
const importNumber = (value, label) => {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    !Number.isFinite(Number(value))
  )
    throw new Error(`Missing or invalid number: ${label}.`);
  return Number(value);
};
export function datasetFromCSV(
  pricesText,
  documentsText,
  meta,
  mapping = {
    company: "companyId",
    time: "t",
    close: "close",
    volume: "volume",
    sector: "sector",
  },
) {
  const parsed = parseCSV(pricesText);
  for (const key of ["company", "time", "close"])
    if (!parsed.headers.includes(mapping[key]))
      throw new Error(`Choose the ${key} column.`);
  const companies = new Map(),
    benchmark = [];
  for (const row of parsed.rows) {
    const id = row[mapping.company]?.trim();
    if (!id)
      throw new Error("Every price row needs a company code or BENCHMARK.");
    const bar = {
      t: importNumber(row[mapping.time], "bar"),
      close: importNumber(row[mapping.close], "close"),
    };
    if (mapping.volume && row[mapping.volume]?.trim())
      bar.volume = importNumber(row[mapping.volume], "volume");
    if (id === "BENCHMARK") benchmark.push(bar);
    else {
      const sector = row[mapping.sector]?.trim() || "Unspecified";
      if (!companies.has(id)) companies.set(id, { id, sector, prices: [] });
      if (companies.get(id).sector !== sector)
        throw new Error(`Inconsistent sectors for ${id}.`);
      companies.get(id).prices.push(bar);
    }
  }
  const docs = new Map();
  if (documentsText?.trim()) {
    const data = parseCSV(documentsText);
    for (const header of [
      "documentId",
      "companyId",
      "t",
      "kind",
      "title",
      "passageId",
      "text",
    ])
      if (!data.headers.includes(header))
        throw new Error(`Documents CSV is missing ${header}.`);
    for (const row of data.rows) {
      const d = {
        id: row.documentId,
        companyId: row.companyId.trim() || null,
        t: importNumber(row.t, "document bar"),
        kind: row.kind,
        title: row.title,
      };
      if (!docs.has(d.id)) docs.set(d.id, { ...d, passages: [] });
      const prior = docs.get(d.id);
      for (const k of ["companyId", "t", "kind", "title"])
        if (prior[k] !== d[k])
          throw new Error(`Conflicting metadata in document ${d.id}.`);
      prior.passages.push({ id: row.passageId, text: row.text });
    }
  }
  return validateDataset({
    version: 1,
    name: meta.name,
    synthetic: meta.synthetic === true,
    cutoff: meta.cutoff,
    horizonBars: meta.horizonBars,
    benchmark,
    companies: [...companies.values()],
    documents: [...docs.values()],
  });
}
export function datasetHealth(d) {
  const admitted = d.documents.filter(
    (x) => classifyItem(x).status === "admitted",
  );
  const coverage = d.companies.map((c) => ({
    id: c.id,
    bars: c.prices.length,
    aligned: c.prices.filter((p) => d.benchmark.some((b) => b.t === p.t))
      .length,
    documents: d.documents.filter((x) => x.companyId === c.id).length,
    primary: admitted.filter((x) => x.companyId === c.id).length,
  }));
  return {
    coverage,
    passages: d.documents.reduce((n, x) => n + x.passages.length, 0),
    missingPrimary: coverage.filter((x) => !x.primary).length,
    shortHistory: coverage.filter((x) => x.aligned < d.horizonBars + 1).length,
    quarantined: d.documents.filter(
      (x) => classifyItem(x).status === "quarantined",
    ).length,
  };
}
export function restoreResearchSession(raw) {
  if (raw?.version !== 1 || !raw.id || !raw.createdAt)
    throw new Error("Unsupported research session.");
  const d = validateDataset(raw.dataset),
    ev = normaliseEvents(raw.events, d);
  // Exclusion counts are audit metadata, not input data. Revalidate source content first.
  d.excluded =
    Number.isInteger(raw.dataset.excluded) && raw.dataset.excluded >= 0
      ? raw.dataset.excluded
      : d.excluded;
  if (
    raw.snapshot !== fingerprint(d) ||
    raw.eventState !== fingerprint({ events: ev })
  )
    throw new Error("Session snapshot does not match its data.");
  const restored = {};
  for (const c of d.companies) {
    const fresh = baselineResearch(d, c.id, ev),
      prior = raw.results?.[c.id];
    if (prior?.mode === "ollama") {
      if (
        JSON.stringify(prior.evidence) !== JSON.stringify(fresh.evidence) ||
        prior.horizonBars !== d.horizonBars ||
        typeof prior.model !== "string" ||
        prior.agents?.length !== 3
      )
        throw new Error(`Saved evidence mismatch for ${c.id}.`);
      const agents = prior.agents.map((a, i) =>
        checkAgentOutput(
          a,
          fresh.evidence,
          ["Fundamentals analyst", "Market analyst", "Skeptical analyst"][i],
        ),
      );
      const judge = checkAgentOutput(
        { ...prior.judge, probability: prior.probability },
        fresh.evidence,
        "Judge",
      );
      restored[c.id] = {
        ...fresh,
        mode: "ollama",
        model: prior.model,
        agents,
        judge,
        probability: judge.probability,
        direction:
          judge.probability > 0.5
            ? "outperform"
            : judge.probability < 0.5
              ? "underperform"
              : "neutral",
        warnings: [
          ...fresh.warnings,
          "Restored local-model interpretation. Exact references do not prove semantic entailment.",
        ],
      };
    } else restored[c.id] = fresh;
  }
  const lim = raw.limits ?? DEFAULT_LIMITS,
    bps = raw.shockBps ?? 100;
  portfolioFor(d, Object.values(restored), lim, bps);
  const comparisons = Array.isArray(raw.comparisons)
    ? structuredClone(raw.comparisons.slice(0, 10))
    : [];
  for (const c of comparisons) {
    const rowOK = (x) =>
      x &&
      typeof x.id === "string" &&
      ["before", "after", "delta"].every((k) => Number.isFinite(x[k]));
    const portfolioOK = (x) =>
      x &&
      Number.isFinite(x.cash) &&
      Number.isFinite(x.stress) &&
      Number.isFinite(x.stats?.maxDrawdown);
    if (
      !c ||
      typeof c.id !== "string" ||
      c.snapshot !== raw.snapshot ||
      !Number.isFinite(Date.parse(c.createdAt)) ||
      typeof c.item?.title !== "string" ||
      typeof c.item?.text !== "string" ||
      !Array.isArray(c.forecasts) ||
      !c.forecasts.every(
        (x) =>
          rowOK(x) &&
          Array.isArray(x.addedEvidence) &&
          x.addedEvidence.every((id) => typeof id === "string"),
      ) ||
      !Array.isArray(c.holdings) ||
      !c.holdings.every(rowOK) ||
      !portfolioOK(c.before) ||
      !portfolioOK(c.after)
    )
      throw new Error("Invalid saved shock comparison.");
    c.assessment = classifyItem(c.item);
  }
  return {
    ...raw,
    comparisons,
    dataset: d,
    events: ev,
    results: restored,
    limits: lim,
    shockBps: bps,
    selected: d.companies.some((c) => c.id === raw.selected)
      ? raw.selected
      : d.companies[0].id,
  };
}
export function compareResearch(before, after, item) {
  if (before.snapshot !== after.snapshot)
    throw new Error("Compare only the same frozen dataset.");
  const rows = Object.keys(before.results).map((id) => {
    const a = before.results[id],
      b = after.results[id];
    return {
      id,
      before: a.probability,
      after: b.probability,
      delta: b.probability - a.probability,
      engineChanged: a.mode !== b.mode || a.model !== b.model,
      addedEvidence: b.evidence
        .filter((e) => !a.evidence.some((x) => x.id === e.id))
        .map((e) => e.id),
    };
  });
  const ids = [
    ...new Set(
      [...before.portfolio.holdings, ...after.portfolio.holdings].map(
        (h) => h.companyId,
      ),
    ),
  ];
  const holdings = ids.map((id) => {
    const a =
        before.portfolio.holdings.find((h) => h.companyId === id)?.weight || 0,
      b = after.portfolio.holdings.find((h) => h.companyId === id)?.weight || 0;
    return { id, before: a, after: b, delta: b - a };
  });
  return {
    id: globalThis.crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    snapshot: before.snapshot,
    item,
    assessment: classifyItem(item),
    forecasts: rows,
    holdings,
    before: before.portfolio,
    after: after.portfolio,
  };
}
const reportEscape = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const reportPct = (x) =>
  Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : "—";
export function researchReportHTML(s) {
  const e = reportEscape,
    r = s.results[s.selected],
    p = s.portfolio;
  if (!r) throw new Error("Select a company to report.");
  const body = `<header><div class="wordmark">SignalDesk<span>.</span></div><p>RESEARCH BRIEF / ${e(s.selected)}</p></header><section class="cover"><p class="label">${s.dataset.synthetic ? "SYNTHETIC DEMONSTRATION" : s.dataset.market ? "REAL MARKET RESEARCH SNAPSHOT" : "IMPORTED RESEARCH SNAPSHOT"}</p><h1>Evidence. Perspective.<br>A considered decision.</h1><p>${e(s.dataset.name)}</p><dl><div><dt>Company</dt><dd>${e(s.selected)} · ${e(r.sector)}</dd></div><div><dt>Probability / horizon</dt><dd>${reportPct(r.probability)} / ${r.horizonBars} bars</dd></div><div><dt>Research engine</dt><dd>${e(r.mode === "ollama" ? `Ollama · ${r.model}` : "Deterministic rules")}</dd></div><div><dt>Research snapshot</dt><dd>${s.dataset.market ? e(marketDate(s.dataset.market.fetchedAt)) : `Bar ${s.dataset.cutoff}`} / ${e(s.snapshot)}</dd></div></dl><small>Generated ${e(s.createdAt)} · Uncalibrated estimates · Paper research only</small></section><section><p class="label">JUDGE’S CONCLUSION</p><h2>Current thesis</h2><p>${e(r.judge.interpretation)}</p><p class="refs">${e(r.judge.evidenceIds.join(" · "))}</p></section><section><p class="label">THE DEBATE</p><h2>Independent perspectives</h2>${r.agents.map((a) => `<article><h3>${e(a.role)} <span>${reportPct(a.probability)}</span></h3><p>${e(a.interpretation)}</p><p class="refs">${e(a.evidenceIds.join(" · "))}</p></article>`).join("")}</section><section><p class="label">PAPER PORTFOLIO</p><h2>Exposure & constraints</h2><p>Universe inputs: ${Object.values(s.results).filter((x) => x.mode === "ollama").length} local AI results; ${Object.values(s.results).filter((x) => x.mode !== "ollama").length} rules baselines.</p><p>Cash ${reportPct(p.cash)} · Historical replay drawdown ${reportPct(p.stats.maxDrawdown)} · Hypothetical rate stress ${reportPct(p.stress)} (${p.shockBps} bps)</p><table><thead><tr><th>Company</th><th>Sector</th><th>Weight</th></tr></thead><tbody>${p.holdings.map((h) => `<tr><td>${e(h.companyId)}</td><td>${e(h.sector)}</td><td>${reportPct(h.weight)}</td></tr>`).join("")}<tr><td>Cash</td><td>Reserve</td><td>${reportPct(p.cash)}</td></tr></tbody></table><p>Company cap ${reportPct(p.limits.position)} · Sector cap ${reportPct(p.limits.sector)} · Replay / stress limit ${reportPct(p.limits.drawdown)}.</p><p class="muted">${e(p.label)}</p></section><section><p class="label">SOURCE APPENDIX</p><h2>Exact evidence passages</h2>${r.evidence.map((x) => `<article><h3>${e(x.title)}</h3><p class="refs">${e(x.id)} · ${e(x.kind)}</p><blockquote>${e(x.quote)}</blockquote>${sourceMarkup(x.source, x.locator)}</article>`).join("")}</section><section><h2>Integrity & limitations</h2><p>${r.feed.filter((x) => x.assessment.status === "admitted").length} admitted feed items; ${r.feed.filter((x) => x.assessment.status !== "admitted").length} held or quarantined.</p><p>${e(r.citationCheck.method)}</p><p>${r.warnings.map(e).join(" ")}</p><p>Source classes are supplied provenance, not external verification. Browser records are editable by their owner. Historical replay has selection bias. Future losses may exceed constraints. No realised forecast outcomes were used as research inputs.</p><p>${e(DISCLAIMER)}</p><p>AI coding assistant: OpenAI Codex. Local inference: Ollama when enabled.</p></section>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>SignalDesk · ${e(s.selected)} research brief</title><style>*{box-sizing:border-box}body{margin:0;background:#edf2f4;color:#183a37;font:16px/1.65 Arial,sans-serif}main{max-width:900px;margin:32px auto;background:white;padding:56px}header{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #d9e4df;padding-bottom:20px}.wordmark{font-size:28px;font-weight:800}.wordmark span{color:#008c72}header p,.label{font-size:12px;letter-spacing:.14em;color:#397567}.cover{padding:45px 0}h1{font-size:46px;line-height:1.14;letter-spacing:-2px;margin:20px 0}h2{font-size:25px}h3{font-size:18px}h3 span{float:right;color:#007a62}section{border-bottom:1px solid #d9e4df;padding:25px 0}dl{display:grid;grid-template-columns:1fr 1fr;gap:16px}dt,small,.muted{color:#59706c}dt{font-size:13px}dd{margin:0;font-weight:600}article{break-inside:avoid;padding:12px 0}blockquote{margin:10px 0;padding-left:18px;border-left:3px solid #8ac7b3;white-space:pre-wrap}.refs{font:12px/1.6 monospace;overflow-wrap:anywhere;color:#416b62}table{border-collapse:collapse;width:100%}th,td{text-align:left;border-bottom:1px solid #e1e8e6;padding:10px}button{background:#007c65;color:white;border:0;padding:12px 20px;border-radius:8px;cursor:pointer}.toolbar{max-width:900px;margin:25px auto;text-align:right}@media(max-width:600px){main{padding:24px;margin:12px}h1{font-size:34px}header{display:block}dl{grid-template-columns:1fr}.toolbar{padding-right:12px}}@media print{body{background:white}main{padding:0;margin:0;max-width:none}.toolbar{display:none}h1{font-size:38px}section{break-inside:auto}h2,h3{break-after:avoid}thead{display:table-header-group}@page{size:A4;margin:18mm}}</style></head><body><div class="toolbar"><button onclick="window.print()">Print / save as PDF</button></div><main>${body}</main></body></html>`;
}
