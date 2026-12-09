import { marketEscape as esc, marketDate } from "./market-info.js";
export function chartView(company, { dataset, chartRange = "all" }) {
  const benchmark = new Map(dataset.benchmark.map((p) => [p.t, p.close]));
  const alignedValues = company.prices.filter((p) => benchmark.has(p.t));
  const values =
    chartRange === "all"
      ? alignedValues
      : alignedValues.slice(-Number(chartRange));
  if (values.length < 2)
    return '<p class="muted small">Not enough aligned benchmark bars to draw a comparison.</p>';
  const first = values[0],
    points = values.map((p) => ({
      t: p.t,
      a: (100 * p.close) / first.close,
      b: (100 * benchmark.get(p.t)) / benchmark.get(first.t),
    }));
  const rawMin = Math.min(...points.flatMap((p) => [p.a, p.b])),
    rawMax = Math.max(...points.flatMap((p) => [p.a, p.b]));
  const pad = Math.max(1, (rawMax - rawMin) * 0.2),
    min = rawMin - pad,
    max = rawMax + pad;
  const X = (t) => 47 + ((t - first.t) / (values.at(-1).t - first.t)) * 491,
    Y = (v) => 165 - ((v - min) / (max - min)) * 139;
  const path = (k) =>
    points
      .map(
        (p, i) => `${i ? "L" : "M"}${X(p.t).toFixed(1)},${Y(p[k]).toFixed(1)}`,
      )
      .join(" ");
  return `<div class="chart-wrap"><div class="legend"><span><i></i>${esc(company.id)}</span><span><i class="grey"></i>Benchmark</span><span>Rebased to 100</span></div><svg class="chart" viewBox="0 0 555 205" role="img" aria-label="${esc(company.id)} and benchmark historical prices rebased to 100, supplied bars through cutoff ${dataset.cutoff}">${[
    0, 0.5, 1,
  ]
    .map((f) => {
      const v = min + (max - min) * f,
        y = Y(v);
      return `<line class="gridline" x1="47" x2="538" y1="${y}" y2="${y}"/><text x="38" y="${y + 4}" text-anchor="end">${v.toFixed(0)}</text>`;
    })
    .join(
      "",
    )}<text x="47" y="15">Index level</text><path class="benchmark-line" d="${path("b")}"/><path class="price-line" d="${path("a")}"/>${[first.t, Math.round((first.t + values.at(-1).t) / 2), values.at(-1).t].map((t) => `<text x="${X(t)}" y="186" text-anchor="middle">${dataset.market ? esc(dataset.benchmark.find((b) => b.t === t)?.date?.slice(0, 10) || "") : t}</text>`).join("")}<text x="292" y="204" text-anchor="middle">${dataset.market ? "Market date" : "Supplied trading bar"}</text></svg><p class="chart-caption" id="chart-summary">Source: supplied price series · bars ${first.t}–${values.at(-1).t}. ${dataset.market ? "Yahoo Finance daily history. " + esc(marketDate(dataset.market.lastBarAt)) : dataset.synthetic ? "Synthetic data." : "Imported research snapshot."}</p><details class="chart-data"><summary>View chart data as a table</summary><div class="table-scroll"><table class="data-table"><caption>${esc(company.name || company.id)} and benchmark · supplied history</caption><thead><tr><th scope="col">${dataset.market ? "Market date" : "Bar"}</th><th scope="col">Company close</th><th scope="col">Benchmark close</th></tr></thead><tbody>${values.map((v) => `<tr><td>${esc(v.date?.slice(0, 10) || v.t)}</td><td>${v.close.toFixed(2)}</td><td>${benchmark.get(v.t).toFixed(2)}</td></tr>`).join("")}</tbody></table></div></details></div>`;
}
