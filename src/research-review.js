import {
  marketEscape as esc,
  marketDate,
  marketFreshness,
} from "./market-info.js";

export function researchReview(dataset, result, portfolio, now = Date.now()) {
  const primary = result.evidence.filter(
    (e) => !["prices", "judge-official"].includes(e.kind),
  );
  const linked = primary.filter((e) => e.source?.url),
    archived = linked.filter((e) => e.source.archived);
  const freshness = marketFreshness(dataset.market?.lastBarAt, now),
    limitedHistory = (result.history?.samples || 0) < 5;
  return [
    {
      label: "Research engine",
      status: result.mode === "ollama" ? "Recorded model" : "Rules baseline",
      detail:
        result.mode === "ollama"
          ? `${result.model}: three analyst calls and a judge. Citation checks do not prove every conclusion.`
          : "Deterministic research perspectives. Local model analysis is available in the locally hosted workspace.",
    },
    {
      label: "Source traceability",
      status: dataset.synthetic
        ? "Synthetic"
        : !linked.length
          ? "Review sources"
          : archived.length
            ? "Includes archive"
            : "Linked sources",
      detail: dataset.synthetic
        ? "Demonstration passages are invented."
        : `${linked.length} linked primary passages; ${primary.length - linked.length} without original URLs; ${archived.length} archived. Check periods, units and context in the original source.`,
    },
    {
      label: "Market freshness",
      status: dataset.synthetic
        ? "Demo timeline"
        : dataset.market
          ? freshness.label
          : "Check imported dates",
      detail: dataset.market
        ? `Latest benchmark daily bar ${marketDate(dataset.market.lastBarAt)}. Retrieval time is separate from the market date.`
        : "A source timestamp and a matching benchmark timeline are needed to assess freshness.",
    },
    {
      label: "Forecast uncertainty",
      status: limitedHistory ? "Limited history" : "Uncalibrated estimate",
      detail: `${result.history?.samples || 0} non-overlapping historical windows for a ${result.horizonBars}-bar horizon. Historical frequency does not establish future forecasting skill.`,
    },
    {
      label: "Portfolio controls",
      status: Object.values(portfolio.checks).every(Boolean)
        ? "Current checks pass"
        : "Review limits",
      detail:
        "Position, sector, historical replay and hypothetical stress checks apply to this paper snapshot. They do not cap future losses.",
    },
  ];
}
export function researchReviewView(dataset, result, portfolio) {
  return `<section class="panel research-review" aria-labelledby="review-title"><div class="panel-header"><h2 id="review-title">Research review</h2><span class="pill">Before you commit</span></div><div class="panel-body"><dl class="review-checks">${researchReview(
    dataset,
    result,
    portfolio,
  )
    .map(
      (row) =>
        `<div><dt>${esc(row.label)}</dt><dd><strong>${esc(row.status)}</strong><p>${esc(row.detail)}</p></dd></div>`,
    )
    .join(
      "",
    )}</dl><p class="small muted">Revisit the thesis after a new filing, a material verified disclosure or stale data. Unverified headlines alone do not change admitted evidence.</p></div></section>`;
}
