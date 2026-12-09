export const MARKET_CATALOG = [
  {
    id: "RELIANCE",
    symbol: "RELIANCE.NS",
    name: "Reliance Industries Limited",
    sector: "Diversified",
    officialURL:
      "https://www.ril.com/news-media/press-releases/financial-and-operational-performance-reliance-industries-limited-ril-2",
    officialTitle: "Reliance · financial and operational results",
  },
  {
    id: "INFY",
    symbol: "INFY.NS",
    name: "Infosys Limited",
    sector: "Information technology",
    officialURL:
      "https://www.infosys.com/investors/shareholder-services/faqs.html",
    officialTitle: "Infosys · official investor financial FAQ",
  },
  {
    id: "TCS",
    symbol: "TCS.NS",
    name: "Tata Consultancy Services Limited",
    sector: "Information technology",
    officialURL: "https://www.tcs.com/investor-relations/investor-faqs",
    officialTitle: "TCS · official investor financial FAQ",
  },
];
export const marketEscape = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function marketDate(value) {
  return value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value)) + " IST"
    : "Not supplied";
}
export function marketFreshness(value, now = Date.now()) {
  const age = now - Date.parse(value);
  if (!Number.isFinite(age))
    return { label: "Time unavailable", state: "unknown" };
  if (age < 0) return { label: "Check provider clock", state: "unknown" };
  return age > 72 * 3600000
    ? { label: "Older daily data · refresh recommended", state: "stale" }
    : { label: "Daily history · may be delayed", state: "daily" };
}
export function sourceMarkup(source, locator = "") {
  if (!source?.url) return "";
  try {
    const link = new URL(source.url);
    if (link.protocol !== "https:" || link.username || link.password) return "";
  } catch {
    return "";
  }
  return `<div class="source-provenance"><a href="${marketEscape(source.url)}" target="_blank" rel="noopener noreferrer">${marketEscape(source.provider || "Open original source")}</a><span>${source.archived ? "Archived excerpt · original retrieval" : "Retrieved"} ${marketEscape(marketDate(source.retrievedAt))}</span>${source.publishedAt ? `<span>Published ${marketEscape(marketDate(source.publishedAt))}</span>` : ""}${locator ? `<span>Locator: ${marketEscape(locator)}</span>` : ""}</div>`;
}
export function marketStatusView(dataset, loading = false, fault = "") {
  const e = marketEscape,
    m = dataset.market,
    age = marketFreshness(m?.lastBarAt);
  return `<section class="market-status ${dataset.synthetic ? "is-demo" : ""}" aria-label="Market data status"><div><span class="pill ${dataset.synthetic ? "amber" : age.state === "stale" ? "amber" : "mint"}">${loading ? "Connecting sources…" : dataset.synthetic ? "Synthetic demo" : m ? "Real market data" : "Imported data · check provenance"}</span><strong>${m ? e(m.benchmarkName) + " benchmark · " + e(age.label) : dataset.synthetic ? "Demo prices and filings are invented." : "Source labels are supplied by the importer."}</strong><p>${m ? `Latest daily bar: ${e(marketDate(m.lastBarAt))}<br>Snapshot fetched: ${e(marketDate(m.fetchedAt))}<br>Company pages may describe earlier periods; retrieval is not publication.` : "Fetch real NSE daily prices, benchmark history and official company passages."}</p></div><div class="market-actions"><button class="button primary" data-action="fetch-market" ${loading ? "disabled" : ""}>${loading ? "Fetching…" : m ? "Refresh market data" : "Load real Indian market data"}</button><button class="button subtle" data-tab="data">Sources & data room</button></div>${fault ? `<div class="notice error" role="alert">${e(fault)} Existing data was preserved.</div>` : ""}${m?.warnings?.length ? `<details><summary>${m.warnings.length} source availability notices</summary>${m.warnings.map((x) => `<p>${e(x)}</p>`).join("")}</details>` : ""}</section>`;
}
