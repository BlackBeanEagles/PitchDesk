import test from "node:test";
import assert from "node:assert/strict";
import { sampleDataset } from "../src/sample.js";
import { validateWorkspaceBackup } from "../src/workspace-backup.js";
const commitment = {
  id: "committed-1",
  companyId: "PREVIOUS_DATASET",
  probability: 0.6,
  horizonBars: 20,
  committedAt: "2026-12-09T20:00:00Z",
};
const backup = () => ({
  dataset: sampleDataset(),
  events: [],
  ledger: [{ ...commitment }],
  outcomes: [{ forecastId: commitment.id, outperformed: 1 }],
});

test("backup round-trip preserves commitments from earlier datasets without sharing mutable references", () => {
  const raw = backup(),
    restored = validateWorkspaceBackup(raw);
  assert.deepEqual(restored.ledger, raw.ledger);
  assert.equal(restored.ledger[0].companyId, "PREVIOUS_DATASET");
  restored.ledger[0].probability = 0.7;
  assert.equal(raw.ledger[0].probability, 0.6);
  assert.deepEqual(
    validateWorkspaceBackup({ dataset: sampleDataset() }).ledger,
    [],
  );
});
test("backups reject duplicate commitments, invalid dates/horizons/probabilities and invalid outcomes", () => {
  for (const change of [
    { id: "" },
    { companyId: "<script>" },
    { probability: NaN },
    { probability: 1.1 },
    { horizonBars: 0 },
    { horizonBars: 61 },
    { horizonBars: 1.5 },
    { committedAt: "not-a-date" },
  ]) {
    const raw = backup();
    Object.assign(raw.ledger[0], change);
    assert.throws(() => validateWorkspaceBackup(raw), /commitment/);
  }
  const duplicate = backup();
  duplicate.ledger.push({ ...commitment });
  assert.throws(() => validateWorkspaceBackup(duplicate), /duplicate/);
  const invalid = backup();
  invalid.outcomes[0].outperformed = 2;
  assert.throws(() => validateWorkspaceBackup(invalid), /outperformed/);
  assert.throws(() => validateWorkspaceBackup(null), /Invalid workspace/);
  assert.throws(
    () => validateWorkspaceBackup({ ...backup(), ledger: {} }),
    /ledger/,
  );
});
test("backups validate risk controls before any caller replaces current state", () => {
  const raw = backup();
  raw.limits = { position: 0, sector: 0.35, drawdown: 0.12 };
  assert.throws(() => validateWorkspaceBackup(raw), /Risk limits/);
  assert.throws(
    () => validateWorkspaceBackup({ ...backup(), shockBps: 1001 }),
    /Shock/,
  );
  assert.equal(backup().ledger[0].probability, 0.6);
});
