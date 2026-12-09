import { sourceMarkup } from "./market-info.js";
import { uiEscape, navIcon } from "./views.js";
export const AGENT_PROFILES = [
  {
    key: "fundamentals",
    label: "Fundamentals",
    name: "Fundamentals analyst",
    icon: "research",
    initial: "F",
    tagline: "Understand the business behind the numbers.",
    description:
      "Examines reported performance, profitability and balance-sheet evidence to form the business case.",
    focus: [
      "Reported growth and operating performance",
      "Debt, funding and balance-sheet exposure",
      "Management commentary and missing business evidence",
    ],
  },
  {
    key: "market",
    label: "Market",
    name: "Market analyst",
    icon: "research",
    initial: "M",
    tagline: "Put the price action in context.",
    description:
      "Studies the supplied price history and benchmark-relative windows, keeping the limits of a small sample visible.",
    focus: [
      "Historical prices and benchmark-relative performance",
      "Non-overlapping forecast-horizon windows",
      "Momentum, sample size and uncertainty",
    ],
  },
  {
    key: "skeptic",
    label: "Skeptic",
    name: "Skeptical analyst",
    icon: "shield",
    initial: "S",
    tagline: "Ask what the thesis might be missing.",
    description:
      "Challenges assumptions, source mismatches and downside risks. With Ollama, this analyst cross-examines the first two arguments.",
    focus: [
      "Weakly supported assumptions and source mismatches",
      "Management risks and scenario sensitivity",
      "Unverified claims, missing evidence and uncertainty",
    ],
  },
  {
    key: "judge",
    label: "Judge",
    name: "Research judge",
    icon: "court",
    initial: "J",
    tagline: "Weigh the disagreement. Record a conclusion.",
    description:
      "Forms the final research interpretation and forecast after considering the analyst arguments and admitted evidence.",
    focus: [
      "Agreement and disagreement across the analysts",
      "Whether the cited evidence supports an observation",
      "The final probability that enters the forecast ledger",
    ],
  },
];
const pagePct = (x, d = 0) =>
  Number.isFinite(x) ? `${(x * 100).toFixed(d)}%` : "—";
export function agentDeskView({ result, activeAgent = "fundamentals" }) {
  const profile =
    AGENT_PROFILES.find((a) => a.key === activeAgent) || AGENT_PROFILES[0];
  const index = AGENT_PROFILES.indexOf(profile),
    isJudge = profile.key === "judge";
  const agent = isJudge
    ? { ...result.judge, probability: result.probability }
    : result.agents[index];
  const cited = (agent.evidenceIds || [])
    .map((id) => result.evidence.find((e) => e.id === id))
    .filter(Boolean);
  const tabs = AGENT_PROFILES.map(
    (a) =>
      `<button role="tab" id="agent-tab-${a.key}" aria-controls="agent-panel" aria-selected="${profile.key === a.key}" tabindex="${profile.key === a.key ? 0 : -1}" data-agent="${a.key}" class="agent-desk-tab ${profile.key === a.key ? "active" : ""}"><span class="agent-tab-avatar">${a.initial}</span><span><strong>${a.label}</strong><small>${a.key === "judge" ? "Final research conclusion" : a.key === "skeptic" ? "Challenge & downside" : a.key === "market" ? "Prices & benchmark" : "Business & filings"}</small></span></button>`,
  ).join("");
  return `<div class="agent-desk-tabs" role="tablist" aria-orientation="horizontal" aria-label="Research agents">${tabs}</div><section id="agent-panel" role="tabpanel" aria-labelledby="agent-tab-${profile.key}" class="agent-desk-panel"><div class="agent-page-heading"><span class="agent-profile-icon">${navIcon(profile.icon)}</span><div><span class="eyebrow">${isJudge ? "FINAL SYNTHESIS" : "ANALYST PERSPECTIVE"} · ${uiEscape(result.companyId)}</span><h2>${profile.name}</h2><p>${profile.tagline}</p></div><span class="pill ${result.mode === "ollama" ? "mint" : ""}">${result.mode === "ollama" ? "Local Ollama result" : "Rules perspective"}</span></div><div class="agent-detail-grid"><div class="agent-main-column"><article class="agent-opinion"><div class="agent-section-label"><h3>${isJudge ? "The final research conclusion" : "The current interpretation"}</h3><span class="small muted">${result.horizonBars}-bar horizon</span></div><p>${uiEscape(agent.interpretation)}</p><div class="agent-probabilities"><div><span>${isJudge ? "Final P(outperform benchmark)" : "Analyst P(outperform benchmark)"}</span><strong class="mono">${pagePct(agent.probability)}</strong><small>Uncalibrated estimate</small></div>${!isJudge ? `<div class="agent-final-reference"><span>Judge’s final estimate</span><strong class="mono">${pagePct(result.probability)}</strong><button class="text-action" data-agent="judge">View the judge ${navIcon("chevron")}</button></div>` : `<div class="agent-final-reference"><span>Forecast commitment</span><p>This is the probability saved when you choose “Commit judge forecast”.</p></div>`}</div></article><section class="agent-evidence"><div class="agent-section-label"><div><span class="eyebrow">FOLLOW THE SOURCE</span><h3>Evidence behind this view</h3></div><span class="pill">${cited.length} cited passages</span></div>${cited.length ? cited.map((e, i) => `<details class="agent-source" ${i === 0 ? "open" : ""}><summary><span>${uiEscape(e.title)}</span><small>${uiEscape(e.id)}</small></summary><div><blockquote>${uiEscape(e.quote)}</blockquote>${sourceMarkup(e.source, e.locator)}<button class="source-link" data-source="${uiEscape(e.id)}">${navIcon("link")}Inspect exact source</button></div></details>`).join("") : '<p class="agent-no-evidence">This perspective has no admitted source references. Treat the interpretation as unsupported and review the other perspectives.</p>'}</section>${isJudge ? `<section class="agent-comparison"><div class="agent-section-label"><h3>The views the judge considered</h3></div>${result.agents.map((a, i) => `<button data-agent="${AGENT_PROFILES[i].key}"><span class="agent-mini-avatar">${AGENT_PROFILES[i].initial}</span><span><strong>${uiEscape(a.role)}</strong><small>${(a.evidenceIds || []).length} source references</small></span><b class="mono">${pagePct(a.probability)}</b>${navIcon("chevron")}</button>`).join("")}</section>` : ""}</div><aside class="agent-mandate"><span class="eyebrow">THE AGENT’S ROLE</span><h3>${profile.tagline}</h3><p>${profile.description}</p><ul>${profile.focus.map((f) => `<li>${f}</li>`).join("")}</ul><div class="agent-method"><h4>How this result was produced</h4><p>${result.mode === "ollama" ? `A separate local model context using ${uiEscape(result.model)}. The skeptical analyst receives the earlier arguments; the judge receives all three.` : "Deterministic rules, presented as an analyst perspective. Choose Ollama and run the agents to generate local model analysis."}</p><p>${isJudge ? "The judge’s probability is the committed forecast." : "This analyst’s probability is one perspective. The judge’s probability is the committed forecast."}</p></div><div class="agent-check-note">${navIcon("shield")}<p>${uiEscape(result.citationCheck.method)}</p></div><button class="button subtle" data-tab="about">Understand the methodology</button></aside></div></section>`;
}
export function aboutView({ dataset, status }) {
  return `<section class="about-intro"><div><span class="eyebrow">ABOUT SIGNALDESK</span><h1>A closer look at<br><em>how the research works.</em></h1><p>Sources, competing perspectives and risk checks. Brought together in a research workspace you can inspect and understand.</p><div class="about-intro-actions"><button class="button primary" data-tab="court">Meet the research agents ${navIcon("chevron")}</button><button class="button subtle" data-tab="research">Explore the workspace</button></div></div><div class="about-photo"><img src="/assets/financial-district.webp" alt="An original illustration of a fictional modern financial district"><span>Perspective starts with a closer look.</span></div></section><section class="about-purpose"><div><span class="eyebrow">THE IDEA BEHIND THE DESK</span><h2>More context.<br><em>More considered questions.</em></h2></div><div><p>Company research can become a maze of headlines, opinions and disconnected numbers. SignalDesk brings the source material and the reasoning into the same place.</p><p>You can read an exact passage, compare the analyst views, review a probability and explore the risks of a paper portfolio. The aim is to make the research process understandable, including the parts that remain uncertain.</p></div></section><section class="about-agents" id="about-agents"><div class="section-heading"><div><span class="eyebrow">FOUR ROLES. DIFFERENT QUESTIONS.</span><h2>Meet your<br><em>research desk.</em></h2></div><p>Each perspective has its own tab. Inspect the argument and the supporting sources before looking at the judge’s final view.</p></div><div class="about-agent-grid">${AGENT_PROFILES.map((a) => `<button class="about-agent-card" data-open-agent="${a.key}"><span class="about-agent-icon">${navIcon(a.icon)}</span><span class="about-agent-name">${a.name}</span><span class="about-agent-description">${a.description}</span><span class="text-action">Explore ${a.label.toLowerCase()} ${navIcon("chevron")}</span></button>`).join("")}</div></section><section class="about-process"><div class="section-heading"><div><span class="eyebrow">FROM SOURCE TO PERSPECTIVE</span><h2>A process you<br><em>can follow.</em></h2></div><p>Every step stays connected to the same company, evidence and dated market snapshot.</p></div><div class="about-process-grid">${[
    [
      "research",
      "Investigate",
      "Read supplied filings and price history. Inspect which feed items were admitted or withheld.",
    ],
    [
      "court",
      "Challenge",
      "Compare the fundamentals, market and skeptical views. Let the judge weigh the arguments.",
    ],
    [
      "league",
      "Commit",
      "Record the final probability and evidence before the forecast horizon elapses.",
    ],
    [
      "portfolio",
      "Test & explain",
      "Check paper allocations, inject a hypothetical shock and explain what changed in plain language.",
    ],
  ]
    .map(
      ([route, label, description]) =>
        `<button data-tab="${route}"><span>${navIcon(route)}</span><strong>${label}</strong><p>${description}</p><small>Open ${label.toLowerCase()} ${navIcon("chevron")}</small></button>`,
    )
    .join(
      "",
    )}</div></section><section class="about-boundaries"><div><span class="eyebrow">A CLEAR VIEW OF THE LIMITS</span><h2>Transparency belongs<br><em>in the product.</em></h2><p>Knowing how a result was produced is part of understanding it.</p></div><div class="about-facts"><div><h3>The data</h3><p>${dataset.synthetic ? "This workspace currently uses invented sample companies and financial data. The Data room connects to real Indian market history and official company sources; this demonstration workspace can also be used offline." : "This workspace uses your imported snapshot and its supplied source classifications."} Snapshots retain their research time and provider bar dates. Source links, retrieved passages and judge attestations remain inspectable; imported source labels are trust boundaries.</p></div><div><h3>The models</h3><p>${status.local ? "The local app connects to Ollama on this computer." : "This hosted preview uses labelled rules. Run the local app to use Ollama."} Local mode uses separate analyst conversations and a judge. Rules mode uses deterministic heuristics and is always labelled.</p></div><div><h3>The checks</h3><p>Source references and exact quotations are inspectable. Invalid references and unsupported numeric assertions are rejected from model output. These checks do not prove full semantic faithfulness, and pattern-based injection detection can miss manipulation.</p></div><div><h3>The outcomes</h3><p>Probabilities are uncalibrated until evaluated. Paper portfolio replay is historical and has selection bias. Risk limits do not guarantee future losses. Forecast commitments are stored in this browser and can be exported; they are not a tamper-proof server ledger.</p></div></div></section><section class="about-faq"><div><span class="eyebrow">BEFORE YOU BEGIN</span><h2>A few useful answers.</h2></div><div class="client-faq"><details><summary>Is SignalDesk financial advice or real trading?</summary><p>No. It is an educational research and paper-portfolio workspace. There are no real-money trades, brokerage connections or promised returns.</p></details><details><summary>Can I verify where a claim came from?</summary><p>Open a source reference to read the exact document passage. Each agent tab keeps the interpretation and cited evidence separate so you can judge the connection yourself.</p></details><details><summary>What gets saved when I commit a forecast?</summary><p>The judge’s final probability, horizon, evidence, model, feed state and snapshot identifier are recorded. Individual analyst estimates remain visible in their own tabs. Later reruns preserve earlier commitments in the browser ledger.</p></details><details><summary>Who is this made for?</summary><p>SignalDesk was built around the PromptWaves challenge: making sourced, manipulation-aware company research and risk-managed paper portfolios understandable to first-time investors. AI coding assistant used: OpenAI Codex. Local research inference: Ollama when enabled.</p></details></div></section><div class="about-closing"><p>Start with a question.<br><strong>Follow it back to the evidence.</strong></p><button class="button primary" data-tab="research">Open the research desk ${navIcon("chevron")}</button></div>`;
}
