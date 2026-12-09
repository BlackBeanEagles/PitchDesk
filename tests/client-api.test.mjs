import test from "node:test";
import assert from "node:assert/strict";
import { readResearchStream } from "../src/client-api.js";

test("research reader preserves UTF-8 across arbitrary byte boundaries and final lines", async () => {
  const bytes = new TextEncoder().encode(
    JSON.stringify({
      type: "progress",
      role: "judge",
      status: "complete",
      message: "₹ · ready",
    }) +
      "\n" +
      JSON.stringify({
        type: "result",
        data: { selected: { companyId: "INFY" } },
      }),
  );
  const response = new Response(
    new ReadableStream({
      start(controller) {
        for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      },
    }),
  );
  const events = [],
    result = await readResearchStream(response, (e) => events.push(e));
  assert.equal(events[0].message, "₹ · ready");
  assert.equal(result.selected.companyId, "INFY");
});
test("research reader reports HTTP, model, malformed and incomplete responses", async () => {
  await assert.rejects(
    readResearchStream(
      new Response(JSON.stringify({ error: "Provider unavailable" }), {
        status: 503,
      }),
    ),
    /Provider unavailable/,
  );
  await assert.rejects(
    readResearchStream(
      new Response('{"type":"error","error":"Citation rejected"}\n'),
    ),
    /Citation rejected/,
  );
  await assert.rejects(
    readResearchStream(new Response('{"type":"progress"}\n')),
    /without a validated result/,
  );
  await assert.rejects(
    readResearchStream(new Response("invalid\n")),
    SyntaxError,
  );
});
