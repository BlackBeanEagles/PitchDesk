import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { IDBFactory } from "fake-indexeddb";
import { sampleDataset } from "../../src/sample.js";
import { analyse } from "../../src/api.js";

const html = await readFile(
  new URL("../../public/index.html", import.meta.url),
  "utf8",
);
const asset = html.match(/<script type="module" src="([^"]+)"/)[1];
const script = await readFile(
  new URL("../../public" + asset, import.meta.url),
  "utf8",
);
export async function until(predicate, description = "Expected UI state") {
  const deadline = Date.now() + 5000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(description);
    await new Promise((r) => setTimeout(r, 5));
  }
}
export async function openApp({
  route = "#research",
  stored = true,
  dataset = sampleDataset(),
  ledger = [],
  factory = new IDBFactory(),
  fetcher,
} = {}) {
  const dom = new JSDOM(html, {
      url: "https://signaldesk.test/" + route,
      runScripts: "outside-only",
      pretendToBeVisual: true,
    }),
    w = dom.window;
  Object.assign(w, {
    structuredClone,
    TextEncoder,
    TextDecoder,
    AbortSignal,
    indexedDB: factory,
  });
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  w.matchMedia = () => ({ matches: false });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
  const downloads = [];
  w.URL.createObjectURL = (blob) => {
    downloads.push(blob);
    return "blob:test";
  };
  w.URL.revokeObjectURL = () => {};
  if (stored)
    w.localStorage.setItem(
      "signaldesk-workspace-v1",
      JSON.stringify({ dataset, ledger }),
    );
  w.fetch =
    fetcher ||
    (async (url, options) => {
      if (url === "/api/status")
        return Response.json({ local: false, ollama: false, models: [] });
      if (url === "/api/market")
        return Response.json(
          { error: "Fixture market unavailable" },
          { status: 503 },
        );
      if (url === "/api/research") {
        const events = [],
          data = await analyse(JSON.parse(options.body), undefined, (e) =>
            events.push({ type: "progress", ...e }),
          );
        return new Response(
          events.map((e) => JSON.stringify(e)).join("\n") +
            "\n" +
            JSON.stringify({ type: "result", data }) +
            "\n",
        );
      }
      throw new Error("Unexpected request: " + url);
    });
  w.eval(script);
  await until(
    () => !w.document.querySelector('[data-action="run"]')?.disabled,
    "App did not become ready",
  );
  return { dom, w, d: w.document, factory, downloads, close: () => w.close() };
}
export async function upload(app, selector, value) {
  const input = app.d.querySelector(selector);
  Object.defineProperty(input, "files", {
    value: [
      {
        size: JSON.stringify(value).length,
        name: "fixture.json",
        text: async () => JSON.stringify(value),
      },
    ],
  });
  input.dispatchEvent(new app.w.Event("change", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 5));
}
