import test from "node:test";
import assert from "node:assert/strict";
import { createOllamaClient } from "../src/server/ollama.js";

test("Ollama transport filters embeddings and constrains generation to supplied evidence IDs", async () => {
  const calls = [],
    client = createOllamaClient(async (url, options) => {
      calls.push({ url, options });
      return url.endsWith("/tags")
        ? Response.json({
            models: [
              { name: "chat:4b" },
              { name: "embed:latest" },
              { name: 12 },
            ],
          })
        : Response.json({
            message: {
              content:
                '{"probability":0.55,"interpretation":"Uncertain","evidenceIds":["source:p1"]}',
            },
          });
    });
  assert.deepEqual(await client.models(), ["chat:4b"]);
  const result = await client.generate(
    "chat:4b",
    "System",
    JSON.stringify({ evidence: [{ id: "source:p1" }] }),
  );
  assert.equal(result.probability, 0.55);
  const request = JSON.parse(calls[1].options.body);
  assert.deepEqual(request.format.properties.evidenceIds.items.enum, [
    "source:p1",
  ]);
  assert.equal(request.options.temperature, 0);
  assert.ok(calls.every((c) => c.url.startsWith("http://127.0.0.1:11434/")));
  await client.generate(
    "chat:4b",
    "Judge",
    JSON.stringify({
      context: JSON.stringify({ evidence: [{ id: "source:p1" }] }),
    }),
  );
});
test("Ollama transport propagates unavailable services, invalid JSON, model errors and aborts", async () => {
  await assert.rejects(
    createOllamaClient(async () => new Response("", { status: 503 })).models(),
    /unavailable/,
  );
  await assert.rejects(
    createOllamaClient(async () => Response.json({})).models(),
    /model list/,
  );
  const content = JSON.stringify({ evidence: [{ id: "p1" }] });
  for (const [response, pattern] of [
    [new Response("", { status: 500 }), /500/],
    [Response.json({ error: "model failed" }), /model failed/],
    [Response.json({ message: { content: "invalid" } }), /invalid JSON/],
  ])
    await assert.rejects(
      createOllamaClient(async () => response).generate("m", "s", content),
      pattern,
    );
  await assert.rejects(
    createOllamaClient(async () => {
      throw new DOMException("cancelled", "AbortError");
    }).generate("m", "s", content),
    { name: "AbortError" },
  );
});
