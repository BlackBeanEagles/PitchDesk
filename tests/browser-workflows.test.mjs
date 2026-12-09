import test from "node:test";
import assert from "node:assert/strict";
import { openApp, until, upload } from "./helpers/browser.mjs";
import { createSessionStore } from "../src/session-store.js";
import { sampleDataset } from "../src/sample.js";
import { marketFixture } from "./helpers/market-fixture.mjs";
import { restoreResearchSession } from "../src/workflows.js";
import {
  baselineResearch,
  validateDataset,
  fingerprint,
} from "../src/engine.js";

for (const [preset, status] of [
  ["rumour", "unverified"],
  ["poison", "quarantined"],
])
  test(`${preset} shock is excluded, compared and restored with unchanged forecasts`, async () => {
    const app = await openApp({ route: "#portfolio" });
    try {
      app.d.querySelector(`[data-preset="${preset}"]`).click();
      await until(() => app.d.querySelector("#event-text").value.length > 0);
      app.d
        .querySelector("#shock-form")
        .dispatchEvent(
          new app.w.Event("submit", { bubbles: true, cancelable: true }),
        );
      await until(() => app.w.location.hash.startsWith("#comparisons"));
      const records = await createSessionStore(app.factory)("all"),
        saved = records.find(
          (x) => x.key.startsWith("saved-") && x.value.events.length === 1,
        );
      assert.ok(saved);
      const restored = restoreResearchSession(saved.value);
      assert.equal(restored.comparisons.length, 1);
      const comparison = restored.comparisons[0];
      assert.equal(comparison.assessment.status, status);
      assert.ok(comparison.forecasts.every((f) => f.delta === 0));
      assert.equal(comparison.before.cash, comparison.after.cash);
    } finally {
      app.close();
    }
  });

test("first visit loads dated market identities and exposes the research review", async () => {
  const dataset = await marketFixture(),
    requests = [];
  const app = await openApp({
    stored: false,
    fetcher: async (url) => {
      requests.push(url);
      return Response.json(
        url === "/api/market"
          ? dataset
          : { local: false, ollama: false, models: [] },
      );
    },
  });
  try {
    await until(() =>
      app.d
        .querySelector(".company-title")
        ?.textContent.includes("Reliance Industries Limited"),
    );
    assert.equal(
      JSON.parse(app.w.localStorage.getItem("signaldesk-workspace-v1")).dataset
        .synthetic,
      false,
    );
    assert.equal(requests.filter((url) => url === "/api/market").length, 1);
    assert.ok(
      app.d.querySelector(".market-status").textContent.includes("2026"),
    );
    assert.ok(app.d.querySelector("#review-title"));
    assert.ok(
      app.d
        .querySelector(".research-review")
        .textContent.includes("Uncalibrated") ||
        app.d
          .querySelector(".research-review")
          .textContent.includes("Limited history"),
    );
  } finally {
    app.close();
  }
});
test("failed research preserves the prior forecast commitment and displayed thesis", async () => {
  const app = await openApp({
    fetcher: async (url) =>
      url === "/api/research"
        ? Response.json(
            { error: "Citation validation failed" },
            { status: 503 },
          )
        : Response.json({ local: false, ollama: false, models: [] }),
  });
  try {
    const thesis = app.d.querySelector(".thesis p").textContent;
    app.d.querySelector('[data-action="commit"]').click();
    await until(
      () =>
        JSON.parse(app.w.localStorage.getItem("signaldesk-workspace-v1")).ledger
          .length === 1,
    );
    app.d.querySelector('[data-action="run"]').click();
    await until(() =>
      app.d.body.textContent.includes("Citation validation failed"),
    );
    assert.equal(app.d.querySelector(".thesis p").textContent, thesis);
    assert.equal(
      JSON.parse(app.w.localStorage.getItem("signaldesk-workspace-v1")).ledger
        .length,
      1,
    );
    assert.equal(app.d.querySelector('[data-action="run"]').disabled, false);
  } finally {
    app.close();
  }
});
test("dataset intake requires review and confirmation while preserving committed forecasts", async () => {
  const app = await openApp();
  try {
    app.d.querySelector('[data-action="commit"]').click();
    await until(
      () =>
        JSON.parse(app.w.localStorage.getItem("signaldesk-workspace-v1")).ledger
          .length === 1,
    );
    app.d.querySelector('[data-tab="data"]').click();
    await upload(app, "#dataset-file", sampleDataset(50));
    await until(() => app.d.querySelector('[data-action="confirm-dataset"]'));
    assert.equal(
      JSON.parse(app.w.localStorage.getItem("signaldesk-workspace-v1")).dataset
        .companies.length,
      12,
    );
    app.d.querySelector('[data-action="confirm-dataset"]').click();
    await until(
      () =>
        JSON.parse(app.w.localStorage.getItem("signaldesk-workspace-v1"))
          .dataset.companies.length === 50,
    );
    assert.equal(
      JSON.parse(app.w.localStorage.getItem("signaldesk-workspace-v1")).ledger
        .length,
      1,
    );
  } finally {
    app.close();
  }
});

test("research saves a complete IndexedDB session and commits forecasts without duplicates", async () => {
  const app = await openApp(),
    { d, w, factory } = app;
  try {
    d.querySelector('[data-action="run"]').click();
    await until(() =>
      d
        .querySelector(".run-activity")
        ?.textContent.includes("Research complete"),
    );
    const store = createSessionStore(factory);
    const records = await store("all");
    assert.ok(records.some((r) => r.key.startsWith("saved-")));
    d.querySelector('[data-action="commit"]').click();
    d.querySelector('[data-action="commit"]').click();
    await until(
      () =>
        JSON.parse(w.localStorage.getItem("signaldesk-workspace-v1")).ledger
          .length === 1,
    );
    const saved = JSON.parse(w.localStorage.getItem("signaldesk-workspace-v1"));
    assert.equal(saved.ledger.length, 1);
    assert.ok(saved.ledger[0].evidence.length);
    assert.ok(
      d.querySelector("#status-announcement").textContent.includes("Portfolio"),
    );
  } finally {
    app.close();
  }
});
test("failed real-data refresh preserves the existing dataset and forecast ledger", async () => {
  const ledger = [
      {
        id: "old",
        companyId: "A04",
        probability: 0.5,
        horizonBars: 20,
        committedAt: new Date().toISOString(),
      },
    ],
    app = await openApp({ ledger });
  try {
    app.d.querySelector('[data-action="fetch-market"]').click();
    await until(() =>
      app.d
        .querySelector('[role="alert"]')
        ?.textContent.includes("Fixture market unavailable"),
    );
    const saved = JSON.parse(
      app.w.localStorage.getItem("signaldesk-workspace-v1"),
    );
    assert.equal(saved.dataset.synthetic, true);
    assert.deepEqual(saved.ledger, ledger);
    assert.ok(
      app.d.querySelector(".company-title").textContent.includes("A01"),
    );
  } finally {
    app.close();
  }
});
test("restoring saved research preserves commitments made after the saved session", async () => {
  const app = await openApp(),
    { d, w } = app;
  try {
    d.querySelector('[data-tab="sessions"]').click();
    await until(() => d.querySelector("#session-name"));
    d.querySelector("#session-name").value = "Original research";
    d.querySelector('[data-action="save-session"]').click();
    await until(() => d.querySelector("[data-restore-session]"));
    d.querySelector('[data-tab="research"]').click();
    await until(() => d.querySelector('[data-action="commit"]'));
    d.querySelector('[data-action="commit"]').click();
    d.querySelector('[data-company="A04"]').click();
    d.querySelector('[data-tab="sessions"]').click();
    await until(() => d.querySelector("[data-restore-session]"));
    d.querySelector("[data-restore-session]").click();
    await until(() =>
      d.querySelector(".company-title")?.textContent.includes("A01"),
    );
    assert.equal(
      JSON.parse(w.localStorage.getItem("signaldesk-workspace-v1")).ledger
        .length,
      1,
    );
    assert.ok(d.querySelector(".company-title").textContent.includes("A01"));
  } finally {
    app.close();
  }
});
test("bad dataset/session/backup files never replace the current research or ledger", async () => {
  const app = await openApp();
  try {
    app.d.querySelector('[data-tab="data"]').click();
    await upload(app, "#dataset-file", { version: 999 });
    await until(() => app.d.body.textContent.includes("Expected dataset"));
    assert.ok(!app.d.querySelector('[data-action="confirm-dataset"]'));
    app.d.querySelector('[data-tab="sessions"]').click();
    await upload(app, "#session-file", { version: 999 });
    await until(() =>
      app.d.body.textContent.includes("Unsupported research session"),
    );
    app.d.querySelector('[data-tab="workspace"]').click();
    await upload(app, "#backup-file", {
      dataset: sampleDataset(),
      ledger: [{ id: "broken" }],
    });
    await until(() =>
      app.d.body.textContent.includes("Invalid or duplicate forecast"),
    );
    app.d.querySelector('[data-tab="research"]').click();
    assert.ok(
      app.d.querySelector(".company-title").textContent.includes("A01"),
    );
  } finally {
    app.close();
  }
});
test("IndexedDB active research restores after reload and source dialogs escape hostile text", async () => {
  const dataset = validateDataset(sampleDataset());
  dataset.documents[0].passages[0].text =
    "Revenue growth: 8%; <img src=x onerror=alert(1)> is quoted untrusted text.";
  const results = Object.fromEntries(
    dataset.companies.map((c) => [c.id, baselineResearch(dataset, c.id)]),
  );
  const app = await openApp({ dataset }),
    store = createSessionStore(app.factory);
  try {
    await store("put", "active", {
      version: 1,
      id: "active",
      createdAt: new Date().toISOString(),
      name: "Stored",
      snapshot: fingerprint(dataset),
      eventState: fingerprint({ events: [] }),
      dataset,
      events: [],
      results,
      selected: "A04",
    });
    const reloaded = await openApp({ dataset, factory: app.factory });
    try {
      await until(() =>
        reloaded.d.querySelector(".company-title")?.textContent.includes("A04"),
      );
      reloaded.d.querySelector('[data-company="A01"]').click();
      await until(() =>
        reloaded.d.querySelector(".company-title")?.textContent.includes("A01"),
      );
      const source = [...reloaded.d.querySelectorAll("[data-source]")].find(
        (b) => b.dataset.source.startsWith(dataset.documents[0].id + ":"),
      );
      assert.ok(source);
      source.click();
      await until(() => reloaded.d.querySelector("#source-dialog[open]"));
      assert.ok(reloaded.d.querySelector("#source-dialog[open]"));
      assert.equal(
        reloaded.d.querySelectorAll("#dialog-content img").length,
        0,
      );
      assert.ok(
        reloaded.d
          .querySelector("#dialog-content")
          .textContent.includes("<img"),
      );
    } finally {
      reloaded.close();
    }
  } finally {
    app.close();
  }
});
