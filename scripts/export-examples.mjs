import { mkdir, writeFile } from "node:fs/promises";
import { sampleDataset } from "../src/sample.js";
import {
  validateDataset,
  baselineResearch,
  portfolioFor,
  DISCLAIMER,
} from "../src/engine.js";
const dir = new URL("../examples/", import.meta.url);
await mkdir(dir, { recursive: true });
const raw = sampleDataset(),
  d = validateDataset(raw),
  research = d.companies.map((c) => baselineResearch(d, c.id));
await writeFile(
  new URL("synthetic-dataset.json", dir),
  JSON.stringify(raw, null, 2),
);
await writeFile(
  new URL("rules-research.json", dir),
  JSON.stringify(
    {
      synthetic: true,
      research,
      paperPortfolio: portfolioFor(d, research),
      disclaimer: DISCLAIMER,
    },
    null,
    2,
  ),
);
console.log("Exported synthetic dataset and rules research example.");
