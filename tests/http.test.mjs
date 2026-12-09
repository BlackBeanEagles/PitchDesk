import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import {
  readRequestJSON,
  assertOrigin,
  streamResearch,
} from "../src/server/http.js";

function request(chunks, headers = {}) {
  return Object.assign(Readable.from(chunks), { headers });
}
test("request reader decodes UTF-8 split across bytes without corrupting source quotations", async () => {
  const bytes = Buffer.from(JSON.stringify({ quote: "₹ revenue · 日本語" }));
  const body = await readRequestJSON(
    request([...bytes].map((b) => Buffer.from([b]))),
    1000,
  );
  assert.equal(body.quote, "₹ revenue · 日本語");
});
test("request reader enforces limits for declared, streamed and pre-parsed payloads", async () => {
  for (const req of [
    request([Buffer.from("{}")], { "content-length": "11" }),
    request([Buffer.from("123456"), Buffer.from("78901")]),
    { headers: {}, body: "x".repeat(11) },
    { headers: {}, body: { long: "x".repeat(11) } },
  ])
    await assert.rejects(readRequestJSON(req, 10), (e) => e.status === 413);
  for (const value of ["{", "null", "[]", "12", '"text"'])
    await assert.rejects(
      readRequestJSON({ headers: {}, body: value }, 100),
      (e) => e.status === 400,
    );
  await assert.rejects(
    readRequestJSON(request([Buffer.from([0xff])]), 100),
    /UTF-8/,
  );
  const circular = {};
  circular.self = circular;
  await assert.rejects(
    readRequestJSON({ headers: {}, body: circular }, 100),
    /serialisable/,
  );
  assert.deepEqual(
    await readRequestJSON(
      { headers: {}, body: Buffer.from('{"ok":true}') },
      100,
    ),
    { ok: true },
  );
});
test("interrupted request rejects instead of leaving research pending", async () => {
  const req = request([]);
  const pending = readRequestJSON(req, 100);
  req.emit("aborted");
  await assert.rejects(pending, /interrupted/);
});
test("same-origin policy rejects malformed, cross-port and downgraded origins", () => {
  for (const origin of [
    "null",
    "broken",
    "https://foreign.test",
    "http://pitchdesk.test",
    "https://pitchdesk.test:4173",
  ])
    assert.throws(
      () => assertOrigin({ headers: { origin } }, "https://pitchdesk.test"),
      (e) => e.status === 403,
    );
  assert.doesNotThrow(() =>
    assertOrigin(
      { headers: { origin: "https://pitchdesk.test" } },
      "https://pitchdesk.test",
    ),
  );
  assert.doesNotThrow(() =>
    assertOrigin({ headers: {} }, "https://pitchdesk.test"),
  );
});
test("stream errors terminate cleanly without a final result; disconnected clients receive no writes", async () => {
  const writes = [],
    res = {
      destroyed: false,
      writeHead() {},
      write: (v) => writes.push(JSON.parse(v)),
      end() {
        this.ended = true;
      },
    };
  await streamResearch(res, {}, async () => {
    throw new Error("Citations invalid");
  });
  assert.deepEqual(writes, [{ type: "error", error: "Citations invalid" }]);
  assert.equal(res.ended, true);
  res.destroyed = true;
  await streamResearch(res, {}, async () => ({ selected: {} }));
  assert.equal(writes.length, 1);
});
