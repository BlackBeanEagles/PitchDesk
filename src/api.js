import {
  validateDataset,
  normaliseEvents,
  baselineResearch,
  ollamaResearch,
  portfolioFor,
  DEFAULT_LIMITS,
  DISCLAIMER,
} from "./engine.js";
export async function analyse(body, generate, onProgress = () => {}) {
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new Error("Research request must be a JSON object.");
  if (body.mode !== undefined && !["rules", "ollama"].includes(body.mode))
    throw new Error("Choose rules or ollama research mode.");
  const dataset = validateDataset(body.dataset),
    events = normaliseEvents(body.events, dataset);
  const mode = body.mode === "ollama" ? "ollama" : "rules";
  if (mode === "ollama" && !generate)
    throw new Error(
      "Ollama runs only in the local app. Open http://127.0.0.1:4173 or select Rules sandbox.",
    );
  const companyId = body.companyId ?? dataset.companies[0].id;
  onProgress({ role: "Evidence", status: "complete" });
  const selected =
    mode === "ollama"
      ? await ollamaResearch(
          dataset,
          companyId,
          events,
          body.model,
          generate,
          onProgress,
        )
      : baselineResearch(dataset, companyId, events);
  if (mode === "rules")
    for (const role of [
      "Fundamentals analyst",
      "Market analyst",
      "Skeptical analyst",
      "Judge",
    ])
      onProgress({ role, status: "complete" });
  // Unresearched holdings use the declared rules baseline, never masquerade as model outputs.
  const research = dataset.companies.map((c) =>
    c.id === companyId ? selected : baselineResearch(dataset, c.id, events),
  );
  const portfolio = portfolioFor(
    dataset,
    research,
    body.limits ?? DEFAULT_LIMITS,
    body.shockBps ?? 100,
  );
  onProgress({ role: "Portfolio", status: "complete" });
  return {
    selected,
    research,
    portfolio,
    cutoff: dataset.cutoff,
    excluded: dataset.excluded,
    disclaimer: DISCLAIMER,
  };
}
