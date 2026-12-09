import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import http from "node:http";
import { createLocalServer } from "../src/server/local-server.js";
import { sampleDataset } from "../src/sample.js";
import { readResearchStream } from "../src/client-api.js";

async function serve(t, options = {}) {
  const server = createLocalServer(options);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  });
  return "http://127.0.0.1:" + server.address().port;
}
const body = (extra = {}) => ({
  dataset: sampleDataset(),
  companyId: "A04",
  mode: "rules",
  ...extra,
});
const post = (base, value) =>
  fetch(base + "/api/research", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof value === "string" ? value : JSON.stringify(value),
  });
test("local HTTP serves built assets and rejects foreign hosts/origins and unsupported methods", async (t) => {
  const base = await serve(t),
    home = await fetch(base),
    html = await home.text();
  assert.equal(home.status, 200);
  assert.match(
    home.headers.get("content-security-policy"),
    /script-src 'self';/,
  );
  const path = html.match(/src="(\/assets\/app-[^"]+\.js)"/)[1];
  assert.equal((await fetch(base + path)).status, 200);
  const hero = await fetch(base + "/assets/financial-district.webp");
  assert.equal(hero.headers.get("content-type"), "image/webp; charset=utf-8");
  assert.equal(
    Buffer.from(await hero.arrayBuffer())
      .subarray(0, 4)
      .toString(),
    "RIFF",
  );
  assert.equal((await fetch(base + "/assets/app-000000000000.js")).status, 404);
  const foreign = await new Promise((resolve, reject) => {
    const req = http.get(base, { headers: { host: "foreign.test" } }, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.on("error", reject);
  });
  assert.equal(foreign, 403);
  assert.equal(
    (await fetch(base, { headers: { origin: "https://foreign.test" } })).status,
    403,
  );
  assert.equal((await fetch(base + "/missing")).status, 404);
  const wrong = await fetch(base + "/api/research");
  assert.equal(wrong.status, 405);
  assert.equal(wrong.headers.get("allow"), "POST");
});
test("local HTTP exposes source failures and offline Ollama without false successful inference", async (t) => {
  let received;
  const base = await serve(t, {
    marketProvider: async (options) => {
      received = options;
      throw new Error("Provider timeout");
    },
    ollama: {
      models: async () => {
        throw new Error("offline");
      },
    },
  });
  const market = await fetch(base + "/api/market?symbols=INFY,TCS&range=1y");
  assert.equal(market.status, 503);
  assert.match((await market.json()).error, /Provider timeout/);
  assert.deepEqual(received, { symbols: ["INFY", "TCS"], range: "1y" });
  const status = await (await fetch(base + "/api/status")).json();
  assert.equal(status.ollama, false);
  assert.deepEqual(status.models, []);
});
test("local HTTP validates JSON and explicit mode, then streams real analysis stages", async (t) => {
  const base = await serve(t);
  for (const bad of ["{", "null", "[]"])
    assert.equal((await post(base, bad)).status, 400);
  assert.equal((await post(base, body({ mode: "invented" }))).status, 400);
  const oversized = await post(base, "x".repeat(5_000_001));
  assert.equal(oversized.status, 413);
  const events = [],
    result = await readResearchStream(
      await post(base, body({ stream: true })),
      (e) => events.push(e),
    );
  assert.equal(result.selected.companyId, "A04");
  assert.equal(events.length, 6);
  assert.ok(result.selected.citationCheck.valid);
});
test("concurrent Ollama requests cannot race during model discovery; locks release after completion", async (t) => {
  let release, entered;
  const started = new Promise((r) => {
      entered = r;
    }),
    wait = new Promise((r) => {
      release = r;
    }),
    calls = [];
  const base = await serve(t, {
    ollama: {
      models: async () => {
        entered();
        await wait;
        return ["fixture"];
      },
      generate: async (_model, system, content) => {
        calls.push(system);
        const context = JSON.parse(content),
          evidence = context.evidence ?? JSON.parse(context.context).evidence;
        return {
          probability: 0.55,
          interpretation:
            "Evidence supports a cautious assessment with uncertainty.",
          evidenceIds: [evidence[0].id],
        };
      },
    },
  });
  const first = post(base, body({ mode: "ollama", model: "fixture" }));
  await started;
  const second = await post(base, body({ mode: "ollama", model: "fixture" }));
  assert.equal(second.status, 409);
  release();
  const response = await first,
    result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.selected.mode, "ollama");
  assert.equal(calls.length, 4);
  assert.equal((await post(base, body())).status, 200);
});
test("invalid installed models and failed inference release the local request lock", async (t) => {
  const base = await serve(t, {
    ollama: {
      models: async () => ["fixture"],
      generate: async () => {
        throw new Error("Inference unavailable");
      },
    },
  });
  assert.equal(
    (await post(base, body({ mode: "ollama", model: "missing" }))).status,
    400,
  );
  const events = await (
    await post(base, body({ mode: "ollama", model: "fixture", stream: true }))
  ).text();
  assert.match(events, /Inference unavailable/);
  assert.ok(!events.includes('"type":"result"'));
  assert.equal((await post(base, body())).status, 200);
});
