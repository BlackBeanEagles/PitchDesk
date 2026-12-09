// Opt-in integration check against the local app; does not commit browser forecasts.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { sampleDataset } from "../src/sample.js";
const base = "http://127.0.0.1:4173";
const status = await (await fetch(base + "/api/status")).json();
assert.ok(status.ollama, "Ollama must be running");
const model =
  process.argv[2] ||
  (status.models.includes("gemma3:4b") ? "gemma3:4b" : status.models[0]);
console.log("Running three analysts and judge using", model);
const r = await fetch(base + "/api/research", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    dataset: sampleDataset(),
    events: [],
    companyId: "A04",
    mode: "ollama",
    model,
  }),
  signal: AbortSignal.timeout(800000),
});
const data = await r.json();
assert.equal(r.status, 200, JSON.stringify(data));
assert.equal(data.selected.mode, "ollama");
assert.equal(data.selected.agents.length, 3);
assert.ok(data.selected.citationCheck.valid);
assert.ok(Object.values(data.portfolio.checks).every(Boolean));
await writeFile(
  new URL("../examples/ollama-research.json", import.meta.url),
  JSON.stringify(data, null, 2),
);
console.log(
  "PASS: local Ollama end-to-end. Probability:",
  data.selected.probability,
  "; citations:",
  data.selected.judge.evidenceIds.join(", "),
);
