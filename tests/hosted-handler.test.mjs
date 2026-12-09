import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { createHostedHandler } from "../src/server/hosted-handler.js";
import { sampleDataset } from "../src/sample.js";

async function invoke(
  options = {},
  marketProvider = async () => ({ real: true }),
) {
  const req = Object.assign(Readable.from(options.chunks || []), {
    url: options.url || "/api/research",
    method: options.method || "POST",
    headers: { host: "pitchdesk.test", ...options.headers },
    ...(options.body !== undefined ? { body: options.body } : {}),
    query: options.query,
  });
  const res = {
    statusCode: 200,
    headers: {},
    output: "",
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    writeHead(code, headers) {
      this.statusCode = code;
      Object.entries(headers).forEach(([k, v]) => this.setHeader(k, v));
    },
    write(v) {
      this.output += v;
    },
    end(v = "") {
      this.output += v;
    },
  };
  await createHostedHandler({ marketProvider })(req, res);
  return res;
}
const body = () => ({
  dataset: sampleDataset(),
  companyId: "A04",
  mode: "rules",
});
test("hosted handler supports platform routing, public status and explicit HTTP methods", async () => {
  assert.equal((await invoke({ url: "/api/no-such-route" })).statusCode, 404);
  const wrong = await invoke({ url: "/api/status" });
  assert.equal(wrong.statusCode, 405);
  assert.equal(wrong.headers.allow, "GET");
  const status = await invoke({ url: "/api/index?path=status", method: "GET" });
  assert.equal(status.statusCode, 200);
  assert.equal(JSON.parse(status.output).ollama, false);
  const forwarded = await invoke({
    url: "/api/status",
    method: "GET",
    headers: {
      "x-forwarded-host": "real-deployment.test",
      origin: "https://real-deployment.test",
    },
  });
  assert.equal(forwarded.statusCode, 200);
});
test("hosted market route preserves chosen symbols/range and reports provider outages", async () => {
  let received;
  const result = await invoke(
    {
      url: "/api/index",
      query: { path: "market", symbols: "INFY,TCS", range: "1y" },
      method: "GET",
    },
    async (options) => {
      received = options;
      return { synthetic: false };
    },
  );
  assert.equal(result.statusCode, 200);
  assert.deepEqual(received, { symbols: ["INFY", "TCS"], range: "1y" });
  const failed = await invoke(
    { url: "/api/market", method: "GET" },
    async () => {
      throw new Error("Upstream unavailable");
    },
  );
  assert.equal(failed.statusCode, 503);
  assert.match(failed.output, /Upstream unavailable/);
});
test("hosted adapter rejects malformed/cross-origin/oversized requests and handles raw UTF-8 bodies", async () => {
  for (const origin of [
    "null",
    "http://pitchdesk.test",
    "https://foreign.test",
  ])
    assert.equal(
      (await invoke({ body: body(), headers: { origin } })).statusCode,
      403,
    );
  for (const invalid of ["{", "null", "[]"])
    assert.equal((await invoke({ body: invalid })).statusCode, 400);
  for (const data of [
    Buffer.from(JSON.stringify(body())),
    JSON.stringify(body()),
    body(),
  ]) {
    const res = await invoke({ body: data });
    assert.equal(res.statusCode, 200);
    assert.equal(JSON.parse(res.output).selected.companyId, "A04");
  }
  const chunks = [Buffer.from(JSON.stringify(body()))],
    streamed = await invoke({ chunks });
  assert.equal(streamed.statusCode, 200);
  const large = await invoke({ chunks: [Buffer.alloc(4_000_001)] });
  assert.equal(large.statusCode, 413);
  assert.equal(
    (await invoke({ body: { ...body(), mode: "other" } })).statusCode,
    400,
  );
});
