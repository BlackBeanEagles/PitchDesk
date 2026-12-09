import test from "node:test";
import assert from "node:assert/strict";
import { sampleDataset } from "../src/sample.js";
import {
  validateDataset,
  baselineResearch,
  portfolioFor,
  fingerprint,
  normaliseEvents,
  ollamaResearch,
} from "../src/engine.js";
import {
  parseCSV,
  datasetFromCSV,
  datasetHealth,
  restoreResearchSession,
  compareResearch,
  researchReportHTML,
} from "../src/workflows.js";
import { analyse } from "../src/api.js";
const state = (events = []) => {
  const dataset = validateDataset(sampleDataset()),
    results = Object.fromEntries(
      dataset.companies.map((c) => [
        c.id,
        baselineResearch(dataset, c.id, events),
      ]),
    );
  return {
    version: 1,
    id: "test-session",
    name: "Research test",
    createdAt: new Date().toISOString(),
    snapshot: fingerprint(dataset),
    eventState: fingerprint({ events }),
    dataset,
    events,
    results,
    selected: "A04",
    limits: { position: 0.15, sector: 0.35, drawdown: 0.12 },
    shockBps: 100,
    portfolio: portfolioFor(dataset, Object.values(results)),
  };
};
const prices =
  "code,bar,price,sector\r\nBENCHMARK,0,100,\r\nBENCHMARK,1,101,\r\nBENCHMARK,2,102,\r\nA01,0,50,Tech\r\nA01,1,51,Tech\r\nA01,2,999,Tech\r\n";
const mapping = {
  company: "code",
  time: "bar",
  close: "price",
  sector: "sector",
};
test("CSV preserves quoted source text and rejects malformed or ambiguous cells", () => {
  assert.equal(
    parseCSV('\ufeffid,text\r\n1,"Quoted, with ""exact""\nnew line"\r\n')
      .rows[0].text,
    'Quoted, with "exact"\nnew line',
  );
  for (const bad of [
    "id,id\n1,2",
    'id,text\n1,"unclosed',
    "id,text\n1,a,b",
    'id,text\n1,"a"b',
  ])
    assert.throws(() => parseCSV(bad));
});
test("mapped CSV honours cutoff, scopes exact passages and diagnoses missing fundamentals", () => {
  const docs =
    'documentId,companyId,t,kind,title,passageId,text\nsource-1,A01,1,filing,Source,p1,"Revenue growth: 9%;"';
  const d = datasetFromCSV(
    prices,
    docs,
    { name: "Fixture", cutoff: 1, horizonBars: 1, synthetic: false },
    mapping,
  );
  assert.equal(d.excluded, 2);
  assert.equal(d.companies[0].prices.at(-1).close, 51);
  assert.equal(d.documents[0].passages[0].text, "Revenue growth: 9%;");
  assert.equal(datasetHealth(d).missingPrimary, 0);
  assert.equal(
    datasetHealth(
      datasetFromCSV(prices, "", { cutoff: 1, horizonBars: 1 }, mapping),
    ).missingPrimary,
    1,
  );
  assert.throws(
    () =>
      datasetFromCSV(
        prices.replace("A01,1,51", "A01,,51"),
        "",
        { cutoff: 1, horizonBars: 1 },
        mapping,
      ),
    /invalid number/,
  );
  assert.throws(
    () =>
      datasetFromCSV(
        prices,
        docs.replace("A01,1,filing", "A02,1,filing"),
        { cutoff: 1, horizonBars: 1 },
        mapping,
      ),
    /Unknown company/,
  );
});
test("full synthetic demo contains 50 anonymised companies and valid source coverage", () => {
  const d = validateDataset(sampleDataset(50));
  assert.equal(d.companies.length, 50);
  assert.equal(datasetHealth(d).missingPrimary, 0);
  assert.equal(d.synthetic, true);
});
test("restoring model research requires the same dataset, horizon and exact admitted evidence", async () => {
  const s = state();
  const generate = async () => ({
    probability: 0.57,
    interpretation: "The supplied evidence indicates uncertainty.",
    evidenceIds: ["A04-results:p2"],
  });
  s.results.A04 = await ollamaResearch(
    s.dataset,
    "A04",
    [],
    "test-model",
    generate,
  );
  const restored = restoreResearchSession(s);
  assert.equal(restored.results.A04.mode, "ollama");
  assert.equal(restored.results.A04.probability, 0.57);
  assert.notEqual(restored.results, s.results);
  const tampered = structuredClone(s);
  tampered.dataset.companies[0].prices[0].close = 999;
  assert.throws(() => restoreResearchSession(tampered), /snapshot/);
  const citation = structuredClone(s);
  citation.results.A04.agents[0].evidenceIds = ["made-up"];
  assert.throws(() => restoreResearchSession(citation), /citation|evidence/i);
  const horizon = structuredClone(s);
  horizon.results.A04.horizonBars = 3;
  assert.throws(() => restoreResearchSession(horizon), /mismatch/);
});
test("progress records actual sequential model calls and reports validation failure", async () => {
  const d = validateDataset(sampleDataset()),
    events = [];
  let calls = 0;
  const progress = [];
  await analyse(
    { dataset: d, companyId: "A04", mode: "ollama", model: "test" },
    async () => {
      calls++;
      return {
        probability: 0.5,
        interpretation: "Evidence remains uncertain.",
        evidenceIds: ["A04-results:p2"],
      };
    },
    (x) => progress.push(x),
  );
  assert.equal(calls, 4);
  assert.deepEqual(
    progress.filter((x) => x.status === "running").map((x) => x.role),
    ["Fundamentals analyst", "Market analyst", "Skeptical analyst", "Judge"],
  );
  assert.equal(progress.at(-1).role, "Portfolio");
  const failed = [];
  await assert.rejects(
    ollamaResearch(
      d,
      "A04",
      events,
      "test",
      async () => ({
        probability: 0.5,
        interpretation: "Uncertain.",
        evidenceIds: ["invented"],
      }),
      (x) => failed.push(x),
    ),
  );
  assert.equal(failed.at(-1).status, "failed");
  assert.ok(failed.some((x) => x.status === "retrying"));
});
test("shock comparison distinguishes held claims, changes in allocations and engine changes", () => {
  const before = state(),
    item = {
      title: "Claim",
      companyId: "A04",
      text: "Anonymous fraud allegation without source.",
      kind: "unverified",
    };
  const after = state(normaliseEvents([item], before.dataset));
  const held = compareResearch(before, after, item);
  assert.ok(held.forecasts.every((x) => x.delta === 0));
  assert.ok(held.holdings.every((x) => x.delta === 0));
  assert.equal(held.assessment.status, "unverified");
  const rate = {
    title: "Rate scenario",
    companyId: null,
    text: "Policy rate increased by 100 bps.",
    kind: "judge-official",
    attested: true,
  };
  const changed = compareResearch(
    before,
    state(normaliseEvents([rate], before.dataset)),
    rate,
  );
  assert.ok(changed.forecasts.some((x) => x.delta < 0));
  assert.ok(changed.holdings.some((x) => x.delta !== 0));
  after.results.A04.mode = "ollama";
  assert.equal(
    compareResearch(before, after, item).forecasts.find((x) => x.id === "A04")
      .engineChanged,
    true,
  );
  assert.throws(
    () => compareResearch(before, { ...after, snapshot: "other" }, item),
    /same frozen/,
  );
});
test("client report includes exact sources, provenance and print styles while escaping hostile text", () => {
  const s = state();
  s.dataset.name = "<script>alert(1)</script>";
  s.results.A04.judge.interpretation = "<img src=x onerror=alert(2)>";
  const html = researchReportHTML(s);
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("&lt;img"));
  assert.ok(!html.includes("<img src=x"));
  assert.ok(html.includes("A04-results:p2"));
  assert.ok(html.includes("SYNTHETIC DEMONSTRATION"));
  assert.ok(html.includes("@media print"));
  assert.ok(
    html.includes("No realised forecast outcomes were used as research inputs"),
  );
});
