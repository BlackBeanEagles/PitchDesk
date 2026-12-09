// Presentational components. Every displayed metric comes from the active workspace.
import { marketDate } from "./market-info.js";
export const uiEscape = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const uiPct = (x, d = 0) =>
  Number.isFinite(x) ? `${(x * 100).toFixed(d)}%` : "—";
export function navIcon(name) {
  const paths = {
    data: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 4 16 4 16 0V5M4 12v7c0 4 16 4 16 0v-7"/>',
    sessions: '<path d="M3 6h7l2 3h9v11H3V6zM7 3h14v3"/>',
    comparisons: '<path d="M9 3v18m6-18v18M3 8h6m6 8h6M3 16h6m6-8h6"/>',
    report: '<path d="M5 3h10l4 4v14H5V3zm9 0v5h5M8 12h8m-8 4h8"/>',
    tour: '<circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5 5-3z"/>',
    about: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
    overview:
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    research: '<path d="M4 19V5m0 14h16M8 14l4-5 4 3 4-7"/>',
    court:
      '<path d="M12 3v18M5 6h14M5 6l-3 7h6L5 6zm14 0-3 7h6l-3-7zM7 21h10"/>',
    league:
      '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h3"/>',
    portfolio:
      '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 12h18m-12 0v3h6v-3"/>',
    learn:
      '<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1m0-15c3-2 6-2 9-1v15c-3-1-6-1-9 1V5z"/>',
    workspace:
      '<path d="M4 7h16M7 4v6m-3 7h16m-7-3v6"/><circle cx="7" cy="7" r="2"/><circle cx="13" cy="17" r="2"/>',
    shield: '<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3zM8 12l3 3 5-6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    star: '<path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.4-5.7-3-5.7 3 1.1-6.4-4.6-4.5 6.4-.9L12 3z"/>',
    download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
    link: '<path d="m10 13 4-4m-5 7-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 0 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
  };
  return `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.research}</svg>`;
}
export function sparkline(prices, label) {
  const vals = prices.map((p) => p.close),
    lo = Math.min(...vals),
    hi = Math.max(...vals),
    span = hi - lo || 1;
  const path = vals
    .map(
      (v, i) =>
        `${i ? "L" : "M"}${((i / (vals.length - 1)) * 96 + 2).toFixed(1)},${(29 - ((v - lo) / span) * 25).toFixed(1)}`,
    )
    .join(" ");
  return `<svg class="sparkline" viewBox="0 0 100 34" role="img" aria-label="${uiEscape(label)}: supplied historical close trend, bars ${prices[0].t} to ${prices.at(-1).t}"><path d="${path}" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`;
}
export function workflowView({ active, companyId, committed }) {
  const steps = [
    ["research", "Research", "Inspect sources"],
    ["court", "Debate", "Challenge the thesis"],
    [
      "league",
      "Commit",
      committed ? "Forecast recorded" : "Record a probability",
    ],
    ["portfolio", "Stress-test", "Check the risks"],
    ["learn", "Understand", "Explain the decision"],
  ];
  return `<nav class="journey" aria-label="Research workflow for ${uiEscape(companyId)}">${steps.map(([id, label, detail]) => `<button class="journey-step ${id === active ? "current" : ""}" data-tab="${id}" ${id === active ? 'aria-current="step"' : ""}><span class="journey-icon">${navIcon(id)}</span><span><strong>${label}</strong><small>${detail}</small></span></button>`).join("")}</nav>`;
}
export function clientHeader({ menuOpen = false, active = "overview" } = {}) {
  const links = `<button data-scroll="approach">The platform</button><button data-tab="court" ${active === "court" ? 'aria-current="page"' : ""}>Agents</button><button data-tab="about" ${active === "about" ? 'aria-current="page"' : ""}>About</button><button data-tab="learn">Learning Lab</button>`;
  return `<header class="client-header"><div class="client-header-inner"><button class="client-brand" data-tab="overview" aria-label="SignalDesk overview"><span class="client-brandmark"><i></i><i></i><i></i></span><span>signaldesk<span class="brand-period">.</span></span></button><nav class="client-nav" aria-label="Product navigation">${links}</nav><div class="client-header-actions"><button class="button primary" data-tab="research">Open workspace ${navIcon("chevron")}</button><button class="client-menu-toggle" id="client-menu-toggle" data-action="client-menu" aria-label="Toggle navigation" aria-expanded="${menuOpen}" aria-controls="client-mobile-menu"><span></span><span></span></button></div></div><nav id="client-mobile-menu" class="client-mobile-menu" aria-label="Mobile product navigation" ${menuOpen ? "" : "hidden"}>${links}<button data-tab="workspace">Data & models</button></nav></header>`;
}
export function overviewView({
  dataset,
  results,
  p,
  events,
  ledger,
  watchlist,
  status,
  snapshot,
  activeFeature = "research",
  marketLoading = false,
  marketFault = "",
}) {
  const rows = dataset.companies.map((c) => ({ ...c, result: results[c.id] }));
  const ranked = [...rows].sort(
    (a, b) => b.result.probability - a.result.probability,
  );
  const feature = ranked[0],
    r = feature.result;
  const feed = [
    ...new Map(
      rows.flatMap((c) => c.result.feed).map((f) => [f.id, f]),
    ).values(),
  ];
  const admitted = feed.filter(
    (f) => f.assessment.status === "admitted",
  ).length;
  const held = feed
    .filter((f) => f.assessment.status !== "admitted")
    .sort(
      (a, b) =>
        (b.assessment.status === "quarantined") -
          (a.assessment.status === "quarantined") ||
        Number(b.id.startsWith("event-")) - Number(a.id.startsWith("event-")),
    );
  const tabs = [
    [
      "research",
      "See the evidence.",
      "Read company filings and inspect the exact passage behind a claim.",
    ],
    [
      "debate",
      "Challenge the thesis.",
      "Compare different analyst perspectives before accepting a conclusion.",
    ],
    [
      "risk",
      "Understand the downside.",
      "Test allocations, cash reserves and hypothetical market shocks.",
    ],
  ];
  const sourceButtons = (ids) =>
    `<div class="citations">${ids.map((id) => `<button class="source-link" data-source="${uiEscape(id)}">${navIcon("link")}${uiEscape(id)}</button>`).join("")}</div>`;
  const example =
    activeFeature === "research"
      ? `<div class="showcase-preview-top"><span class="document-icon">${navIcon("league")}</span><div><strong>Company ${uiEscape(feature.id)}</strong><small>Evidence-backed company brief</small></div><span class="pill mint">Source linked</span></div><div class="document-quote"><span class="eyebrow">From the supplied filing</span><blockquote>${uiEscape(r.evidence.find((e) => e.kind === "filing")?.quote || r.evidence[0].quote)}</blockquote>${sourceButtons([r.evidence.find((e) => e.kind === "filing")?.id || r.evidence[0].id])}</div><div class="preview-thesis"><span class="eyebrow">The research interpretation</span><p>${uiEscape(r.judge.interpretation)}</p></div><button class="text-action" data-open-company="${uiEscape(feature.id)}">Explore the full research brief ${navIcon("chevron")}</button>`
      : activeFeature === "debate"
        ? `<div class="showcase-preview-top"><span class="document-icon">${navIcon("court")}</span><div><strong>The thesis, challenged</strong><small>Company ${uiEscape(feature.id)} · ${r.mode === "ollama" ? "Ollama analysts" : "rules-based perspectives"}</small></div></div><div class="preview-agents">${r.agents.map((agent, i) => `<div><span class="agent-avatar">${["F", "M", "S"][i]}</span><span><strong>${uiEscape(agent.role)}</strong><small>${uiEscape(agent.interpretation)}</small></span><b class="mono">${uiPct(agent.probability)}</b></div>`).join("")}</div><div class="preview-verdict"><span>Judge’s P(outperform)</span><strong class="mono">${uiPct(r.probability)}</strong></div><p class="preview-caption">${dataset.horizonBars}-bar horizon · uncalibrated probabilities</p><button class="text-action" data-open-company="${uiEscape(feature.id)}" data-open-view="court">Inspect the debate ${navIcon("chevron")}</button>`
        : `<div class="showcase-preview-top"><span class="document-icon">${navIcon("portfolio")}</span><div><strong>Room for uncertainty</strong><small>Current paper portfolio · no real trades</small></div></div><div class="preview-allocation"><span>Cash reserve</span><strong class="mono">${uiPct(p.cash, 1)}</strong><div class="preview-allocation-bar"><i style="width:${(1 - p.cash) * 100}%"></i></div><div><span>Allocated ${uiPct(1 - p.cash, 1)}</span><span>Cash ${uiPct(p.cash, 1)}</span></div></div><div class="preview-risk-grid"><div><span>Position limit</span><strong>${uiPct(p.limits.position)}</strong></div><div><span>Sector limit</span><strong>${uiPct(p.limits.sector)}</strong></div><div><span>${p.shockBps} bps rate scenario</span><strong>${uiPct(p.stress, 2)}</strong></div></div><p class="preview-caption">Hypothetical linear rate stress. Limits cannot guarantee future losses.</p><button class="text-action" data-tab="portfolio">Open the Flight Simulator ${navIcon("chevron")}</button>`;
  return `<section class="client-hero" aria-labelledby="client-hero-title"><img class="client-hero-photo" src="/assets/financial-district.webp" alt="" fetchpriority="high" aria-hidden="true"><div class="client-hero-copy"><span class="hero-overline">${navIcon("shield")}AI RESEARCH. EVIDENCE FIRST.</span><h1 id="client-hero-title">Clarity beyond<br><em>the market noise.</em></h1><p>Turn scattered information into a research perspective you can question, verify and understand.</p><div class="client-hero-actions"><button class="button primary" data-tab="research">Explore the research desk ${navIcon("chevron")}</button><button class="button hero-secondary" data-scroll="approach">Discover the platform</button></div><div class="client-hero-disclosure">${marketLoading ? "Connecting real Indian market sources…" : dataset.market ? "NSE daily snapshot · " + marketDate(dataset.market.lastBarAt) : dataset.synthetic ? "Synthetic demo · use Data room for real data" : "Imported research snapshot"}<span>·</span>Paper trading only</div></div></section><div class="client-principles" aria-label="Research principles"><span>Designed around<br><strong>better questions.</strong></span>${[
    ["league", "Source-linked research"],
    ["court", "Multiple perspectives"],
    ["shield", "Visible uncertainty"],
    ["portfolio", "Paper portfolios"],
  ]
    .map(([ic, label]) => `<span>${navIcon(ic)}${label}</span>`)
    .join(
      "",
    )}</div><section class="client-approach" id="approach"><div class="section-heading"><div><span class="eyebrow">THOUGHTFUL BY DESIGN</span><h2>More perspective.<br><em>Less guesswork.</em></h2></div><p>From the first source to the final forecast, follow the reasoning behind the research. Every stage gives you a closer look.</p></div><div class="approach-grid"><div class="approach-tabs" role="tablist" aria-orientation="vertical" aria-label="Explore the research platform">${tabs.map(([id, title, description]) => `<button id="feature-${id}" role="tab" tabindex="${activeFeature === id ? 0 : -1}" aria-selected="${activeFeature === id}" aria-controls="feature-panel" class="approach-tab ${activeFeature === id ? "active" : ""}" data-feature="${id}"><span class="approach-icon">${navIcon(id === "debate" ? "court" : id === "risk" ? "portfolio" : "research")}</span><span><strong>${title}</strong><small>${description}</small></span>${navIcon("chevron")}</button>`).join("")}<div class="approach-footnote">${navIcon("shield")}Education and paper research. No promised returns.</div></div><div class="showcase-frame"><div class="showcase-frame-bar"><span class="mini-brand">signaldesk.</span><span>${dataset.synthetic ? "SYNTHETIC EXAMPLE" : "CURRENT SNAPSHOT"}</span><span class="preview-window-dots" aria-hidden="true"><i></i><i></i><i></i></span></div><div id="feature-panel" class="showcase-preview" role="tabpanel" aria-labelledby="feature-${activeFeature}">${example}</div></div></div></section><section class="home-about-link"><div><span class="eyebrow">UNDERSTAND THE PROCESS</span><h2>A closer look<br>at how it works.</h2></div><p>Meet the four research roles and learn how sources, forecasts and paper portfolios fit together.</p><button class="button subtle" data-tab="about">About SignalDesk ${navIcon("chevron")}</button></section>`;
}
export function universeView({
  dataset,
  results,
  selected,
  search,
  sector,
  watchOnly,
  watchlist,
}) {
  const matches = dataset.companies.filter(
    (c) =>
      (!search ||
        `${c.id} ${c.name || ""} ${c.symbol || ""} ${c.sector}`
          .toLowerCase()
          .includes(search.toLowerCase())) &&
      (!sector || c.sector === sector) &&
      (!watchOnly || watchlist.includes(c.id)),
  );
  return `<section class="panel universe-panel"><div class="panel-header"><h2>Company universe</h2><span class="muted small">${matches.length} / ${dataset.companies.length}</span></div><div class="universe-tools"><label class="search-field">${navIcon("search")}<input id="company-search" type="search" placeholder="Search code or sector" aria-label="Search companies" value="${uiEscape(search)}"></label><select id="sector-filter" aria-label="Filter companies by sector"><option value="">All sectors</option>${[...new Set(dataset.companies.map((c) => c.sector))].map((s) => `<option value="${uiEscape(s)}" ${sector === s ? "selected" : ""}>${uiEscape(s)}</option>`).join("")}</select><button class="watch-filter ${watchOnly ? "on" : ""}" data-action="watch-filter" aria-pressed="${watchOnly}">${navIcon("star")}Watchlist</button></div><div class="universe-scroll"><table class="universe-table"><thead><tr><th>Company / sector</th><th class="text-right">P(outperform)</th><th><span class="sr-only">Watchlist</span></th></tr></thead><tbody>${matches.map((c) => `<tr class="${c.id === selected ? "selected" : ""}"><td><button class="company-button" data-company="${uiEscape(c.id)}"><strong>${uiEscape(c.id)}</strong><small>${uiEscape(c.name || c.sector)}</small></button></td><td class="percent-cell ${results[c.id].probability > 0.5 ? "positive" : "muted"}">${uiPct(results[c.id].probability)}<span class="prob-track"><span style="width:${results[c.id].probability * 100}%"></span></span></td><td><button class="star-button ${watchlist.includes(c.id) ? "saved" : ""}" data-watch="${uiEscape(c.id)}" aria-label="${watchlist.includes(c.id) ? "Remove" : "Add"} ${uiEscape(c.id)} ${watchlist.includes(c.id) ? "from" : "to"} watchlist" aria-pressed="${watchlist.includes(c.id)}">${navIcon("star")}</button></td></tr>`).join("")}</tbody></table>${matches.length ? "" : `<div class="empty"><strong>No matching companies.</strong>Try another code or sector, or turn off the watchlist filter.<br><button class="button small" style="margin-top:12px" data-action="clear-filters">Clear filters</button></div>`}</div><p class="panel-footnote">Estimated benchmark outperformance · ${dataset.horizonBars} bars · uncalibrated</p></section>`;
}
