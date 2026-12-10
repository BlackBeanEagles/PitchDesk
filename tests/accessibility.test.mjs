import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import axe from "axe-core";
import { sampleDataset } from "../src/sample.js";

const html = await readFile(
  new URL("../public/index.html", import.meta.url),
  "utf8",
);
const asset = html.match(/<script type="module" src="([^"]+)"/)[1];
const script = await readFile(
  new URL("../public" + asset, import.meta.url),
  "utf8",
);
async function open(route = "") {
  const dom = new JSDOM(html, {
    url: "https://signaldesk.test/" + route,
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = dom.window;
  w.structuredClone = structuredClone;
  w.TextEncoder = TextEncoder;
  w.TextDecoder = TextDecoder;
  w.AbortSignal = AbortSignal;
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.localStorage.setItem(
    "signaldesk-workspace-v1",
    JSON.stringify({ dataset: sampleDataset() }),
  );
  w.fetch = async () =>
    Response.json({ local: false, ollama: false, models: [] });
  w.eval(script);
  await new Promise((r) => setTimeout(r, 10));
  w.eval(axe.source);
  return dom;
}
for (const route of [
  "",
  "#research",
  "#agents/fundamentals",
  "#data",
  "#sessions",
  "#comparisons",
  "#report",
  "#tour",
  "#workspace",
  "#about",
  "#learn",
  "#forecasts",
  "#portfolio",
])
  test(
    "accessible landmarks, names and semantics: " + (route || "home"),
    async () => {
      const dom = await open(route);
      try {
        const result = await dom.window.axe.run(dom.window.document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"],
          },
          rules: { "color-contrast": { enabled: false } },
        });
        assert.equal(
          result.violations.length,
          0,
          JSON.stringify(
            result.violations.map((v) => ({
              id: v.id,
              nodes: v.nodes.map((n) => n.target),
            })),
          ),
        );
        assert.equal(dom.window.document.querySelectorAll("h1").length, 1);
      } finally {
        dom.window.close();
      }
    },
  );
test("skip link moves focus without changing routes; tabs support arrows and maintain focus", async () => {
  const dom = await open("#agents/fundamentals"),
    w = dom.window,
    d = w.document;
  try {
    d.querySelector(".skip-link").click();
    assert.equal(d.activeElement.id, "main-content");
    assert.equal(w.location.hash, "#agents/fundamentals");
    const first = d.querySelector('[data-agent="fundamentals"]');
    first.focus();
    first.dispatchEvent(
      new w.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    assert.equal(d.activeElement.dataset.agent, "market");
    assert.equal(
      d.querySelector('[data-agent="market"]').getAttribute("aria-selected"),
      "true",
    );
    assert.equal(d.querySelectorAll('[data-agent][tabindex="0"]').length, 1);
  } finally {
    w.close();
  }
});
test("search keeps keyboard focus and caret after dynamic rendering", async () => {
  const dom = await open("#research"),
    w = dom.window,
    d = w.document;
  try {
    const input = d.querySelector("#company-search");
    assert.ok(input);
    input.focus();
    input.value = "A0";
    input.setSelectionRange(1, 1);
    input.dispatchEvent(new w.Event("input", { bubbles: true }));
    assert.equal(d.activeElement.id, "company-search");
    assert.equal(d.activeElement.selectionStart, 1);
    assert.ok(d.querySelector(".chart-data table caption"));
  } finally {
    w.close();
  }
});
test("visible brand matches the browser title on home and About", async () => {
  for (const route of ["", "#about"]) {
    const dom = await open(route);
    try {
      const document = dom.window.document;
      assert.match(document.title, /PitchDesk/);
      assert.match(
        document.querySelector(".client-brand").textContent,
        /PitchDesk/,
      );
      assert.equal(
        document.querySelector(".client-brandmark img").getAttribute("src"),
        "/assets/pitchdesk-mark.svg",
      );
      assert.doesNotMatch(document.body.textContent, /signaldesk/i);
    } finally {
      dom.window.close();
    }
  }
});
