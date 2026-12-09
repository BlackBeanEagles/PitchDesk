import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { sampleDataset } from "../src/sample.js";
import { validateDataset } from "../src/engine.js";
import { formatRoute, parseRoute, ROUTE_NAMES } from "../src/navigation.js";
import { chartView } from "../src/chart-view.js";
const dataset = validateDataset(sampleDataset());
const state = {
  dataset,
  selected: "A04",
  activeAgent: "fundamentals",
  agents: ["fundamentals", "market", "skeptic", "judge"],
};
test("all navigation routes round-trip; invalid companies/agents never mutate selection", () => {
  for (const tab of Object.keys(ROUTE_NAMES)) {
    const parsed = parseRoute(formatRoute({ ...state, tab }), state);
    assert.equal(parsed.tab, tab);
    assert.equal(parsed.selected, "A04");
  }
  assert.equal(
    parseRoute("#agents/market?company=A05", state).activeAgent,
    "market",
  );
  assert.equal(parseRoute("#research?company=UNKNOWN", state).selected, "A04");
  assert.equal(
    parseRoute("#agents/unknown", state).activeAgent,
    "fundamentals",
  );
  assert.equal(parseRoute("#unknown", state).tab, "overview");
});
test("chart table contains the plotted range and escapes imported identities", () => {
  const c = structuredClone(dataset.companies[0]);
  c.name = "<img src=x onerror=alert(1)>";
  const dom = new JSDOM(chartView(c, { dataset, chartRange: "20" })),
    d = dom.window.document;
  assert.equal(d.querySelectorAll("tbody tr").length, 20);
  assert.equal(d.querySelectorAll("img").length, 0);
  assert.equal(
    d.querySelector("caption").textContent,
    "<img src=x onerror=alert(1)> and benchmark · supplied history",
  );
  assert.equal(d.querySelectorAll('svg[role="img"]').length, 1);
  dom.window.close();
  const sparse = { ...c, prices: [c.prices[0]] };
  assert.match(chartView(sparse, { dataset }), /Not enough aligned/);
});
