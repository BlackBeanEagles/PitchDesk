// Opt-in: requires the local server and network access; Ollama only with --ollama.
import assert from "node:assert/strict";
import { readResearchStream } from "../src/client-api.js";
const base = process.env.SIGNALDESK_TEST_URL || "http://127.0.0.1:4173";
const response = await fetch(base + "/api/market", {
  signal: AbortSignal.timeout(30000),
});
const dataset = await response.json();
assert.equal(response.status, 200, JSON.stringify(dataset));
assert.equal(dataset.synthetic, false);
assert.ok(dataset.market.fetchedAt);
console.log(
  "Real provider snapshot:",
  JSON.stringify({
    fetchedAt: dataset.market.fetchedAt,
    lastBarAt: dataset.market.lastBarAt,
    companies: dataset.companies.map((c) => ({
      name: c.name,
      bars: c.prices.length,
      lastClose: c.prices.at(-1).close,
    })),
    primaryPages: dataset.documents.filter((d) => d.kind === "company").length,
    warnings: dataset.market.warnings,
  }),
);
for (const mode of process.argv.includes("--ollama")
  ? ["rules", "ollama"]
  : ["rules"]) {
  const events = [];
  const result = await readResearchStream(
    await fetch(base + "/api/research", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        dataset,
        companyId: "INFY",
        events: [],
        mode,
        model: "gemma3:4b",
        stream: true,
      }),
      signal: AbortSignal.timeout(800000),
    }),
    (e) => {
      events.push(e);
      console.log(mode, e.role, e.status);
    },
  );
  assert.equal(result.selected.mode, mode);
  assert.equal(result.selected.agents.length, 3);
  assert.ok(result.selected.citationCheck.valid);
  assert.ok(Object.values(result.portfolio.checks).every(Boolean));
  assert.ok(result.selected.evidence.every((e) => e.source?.retrievedAt));
  console.log(
    "PASS:",
    mode,
    "probability",
    result.selected.probability,
    "evidence",
    result.selected.evidence.length,
    "progress events",
    events.length,
  );
}
