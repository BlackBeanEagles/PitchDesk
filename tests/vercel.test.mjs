import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/index.mjs";
import { sampleDataset } from "../src/sample.js";
async function request(route, body, headers = {}) {
  const req = {
    method: body ? "POST" : "GET",
    url: "/api/index?path=" + route,
    query: { path: route },
    headers: { host: "pitchdesk.test", ...headers },
    body,
  };
  const res = {
    headers: {},
    statusCode: 200,
    output: "",
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    writeHead(code, headers) {
      this.statusCode = code;
      Object.entries(headers).forEach(([k, v]) => this.setHeader(k, v));
    },
    write(value) {
      this.output += value;
    },
    end(value = "") {
      this.output += value;
    },
  };
  await handler(req, res);
  return res;
}
test("Vercel adapter serves status, rejects other origins and streams genuine research stages", async () => {
  const status = await request("status");
  assert.equal(status.statusCode, 200);
  assert.equal(JSON.parse(status.output).local, false);
  const body = {
    dataset: sampleDataset(),
    companyId: "A04",
    mode: "rules",
    stream: true,
  };
  assert.equal(
    (await request("research", body, { origin: "https://foreign.test" }))
      .statusCode,
    403,
  );
  const res = await request("research", body, {
    origin: "https://pitchdesk.test",
  });
  assert.equal(res.statusCode, 200);
  assert.match(res.headers["content-type"], /ndjson/);
  const events = res.output.trim().split("\n").map(JSON.parse);
  assert.equal(events.filter((e) => e.type === "progress").length, 6);
  assert.equal(events.at(-1).data.selected.companyId, "A04");
  const offline = await request("research", { ...body, mode: "ollama" });
  assert.equal(JSON.parse(offline.output.trim()).type, "error");
  assert.match(offline.output, /local app/);
});
test("Vercel adapter enforces its hosted request size limit", async () => {
  const res = await request("research", "a".repeat(4_000_001));
  assert.equal(res.statusCode, 413);
});
