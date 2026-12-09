import { writeFile, mkdir } from "node:fs/promises";
import { sampleDataset } from "../src/sample.js";
import {
  validateDataset,
  baselineResearch,
  portfolioFor,
  fingerprint,
} from "../src/engine.js";
import { datasetFromCSV, researchReportHTML } from "../src/workflows.js";
const dir = new URL("../examples/dataset-kit/", import.meta.url);
await mkdir(dir, { recursive: true });
const raw = sampleDataset(50),
  d = validateDataset(raw),
  quote = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const prices =
  [
    ["companyId", "sector", "t", "close", "volume"],
    ...d.benchmark.map((p) => ["BENCHMARK", "", p.t, p.close, p.volume]),
    ...d.companies.flatMap((c) =>
      c.prices.map((p) => [c.id, c.sector, p.t, p.close, p.volume]),
    ),
  ]
    .map((r) => r.map(quote).join(","))
    .join("\r\n") + "\r\n";
const documents =
  [
    ["documentId", "companyId", "t", "kind", "title", "passageId", "text"],
    ...d.documents.flatMap((x) =>
      x.passages.map((p) => [
        x.id,
        x.companyId ?? "",
        x.t,
        x.kind,
        x.title,
        p.id,
        p.text,
      ]),
    ),
  ]
    .map((r) => r.map(quote).join(","))
    .join("\r\n") + "\r\n";
const roundTrip = datasetFromCSV(prices, documents, {
  name: d.name,
  synthetic: true,
  cutoff: d.cutoff,
  horizonBars: d.horizonBars,
});
if (fingerprint(roundTrip) !== fingerprint(d))
  throw new Error("Dataset kit round-trip mismatch.");
const results = Object.fromEntries(
  d.companies.map((c) => [c.id, baselineResearch(d, c.id)]),
);
await Promise.all([
  writeFile(
    new URL("synthetic-50-companies.json", dir),
    JSON.stringify(raw, null, 2),
  ),
  writeFile(new URL("prices.csv", dir), prices),
  writeFile(new URL("documents.csv", dir), documents),
  writeFile(
    new URL("metadata.json", dir),
    JSON.stringify(
      {
        name: d.name,
        synthetic: true,
        cutoff: d.cutoff,
        horizonBars: d.horizonBars,
      },
      null,
      2,
    ),
  ),
  writeFile(
    new URL("../sample-client-report.html", dir),
    researchReportHTML({
      dataset: d,
      results,
      portfolio: portfolioFor(d, Object.values(results)),
      selected: "A04",
      snapshot: fingerprint(d),
      createdAt: new Date().toISOString(),
    }),
  ),
]);
console.log(
  "Exported 50-company synthetic JSON, mapped CSV kit and sample client report. CSV round-trip passed.",
);
