import {
  validateDataset,
  normaliseEvents,
  portfolioFor,
  brierScore,
  DEFAULT_LIMITS,
} from "./engine.js";

export function validateWorkspaceBackup(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new Error("Invalid workspace backup.");
  const dataset = validateDataset(raw.dataset),
    events = normaliseEvents(raw.events, dataset);
  const ledger = raw.ledger ?? [];
  if (!Array.isArray(ledger) || ledger.length > 10000)
    throw new Error("Invalid forecast ledger in backup.");
  const ids = new Set();
  for (const f of ledger) {
    if (
      !f ||
      typeof f.id !== "string" ||
      !f.id ||
      ids.has(f.id) ||
      typeof f.companyId !== "string" ||
      !/^[A-Za-z0-9_-]{1,40}$/.test(f.companyId) ||
      !Number.isFinite(f.probability) ||
      f.probability < 0 ||
      f.probability > 1 ||
      !Number.isInteger(f.horizonBars) ||
      f.horizonBars < 1 ||
      f.horizonBars > 60 ||
      typeof f.committedAt !== "string" ||
      !Number.isFinite(Date.parse(f.committedAt))
    )
      throw new Error("Invalid or duplicate forecast commitment in backup.");
    ids.add(f.id);
  }
  const outcomes = raw.outcomes ?? [],
    limits = raw.limits ?? { ...DEFAULT_LIMITS },
    shockBps = raw.shockBps ?? 100;
  brierScore(ledger, outcomes);
  portfolioFor(dataset, [], limits, shockBps);
  // Commitments from an earlier dataset are deliberately retained.
  return {
    dataset,
    events,
    ledger: structuredClone(ledger),
    outcomes: structuredClone(outcomes),
    limits: { ...limits },
    shockBps,
  };
}
