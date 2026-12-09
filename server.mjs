import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { analyse } from "./src/api.js";
import { fetchIndianMarket } from "./src/market.js";
const PORT = Number(process.env.PORT || 4173),
  OLLAMA = "http://127.0.0.1:11434";
let busy = false;
async function models() {
  const r = await fetch(`${OLLAMA}/api/tags`, {
    signal: AbortSignal.timeout(4000),
  });
  if (!r.ok) throw new Error("Ollama unavailable");
  return (await r.json()).models
    .map((m) => m.name)
    .filter((n) => !n.includes("embed"));
}
async function generate(model, system, content) {
  const parsed = JSON.parse(content),
    evidence = parsed.evidence ?? JSON.parse(parsed.context).evidence;
  const schema = {
    type: "object",
    properties: {
      probability: { type: "number", minimum: 0.05, maximum: 0.95 },
      interpretation: { type: "string", maxLength: 600 },
      evidenceIds: {
        type: "array",
        minItems: 1,
        maxItems: 8,
        items: { type: "string", enum: evidence.map((e) => e.id) },
      },
    },
    required: ["probability", "interpretation", "evidenceIds"],
    additionalProperties: false,
  };
  const r = await fetch(`${OLLAMA}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(180000),
    body: JSON.stringify({
      model,
      stream: false,
      format: schema,
      options: { temperature: 0, num_predict: 480, num_ctx: 6144 },
      messages: [
        {
          role: "system",
          content: system + " Keep interpretation under forty words.",
        },
        { role: "user", content },
      ],
    }),
  });
  if (!r.ok)
    throw new Error(
      `Ollama inference returned ${r.status}. Check the model and local service.`,
    );
  const data = await r.json();
  if (data.error) throw new Error(`Ollama: ${data.error}`);
  try {
    return JSON.parse(data.message.content);
  } catch {
    throw new Error(
      "Ollama returned invalid JSON. No forecast committed. Try another model.",
    );
  }
}
function send(res, status, body, type = "application/json") {
  res.writeHead(status, {
    "Content-Type": `${type}; charset=utf-8`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
  });
  res.end(type === "application/json" ? JSON.stringify(body) : body);
}
async function bodyOf(req) {
  let data = "",
    size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 5_000_000) throw new Error("Dataset request exceeds 5 MB.");
    data += chunk;
  }
  return JSON.parse(data);
}
const server = http.createServer(async (req, res) => {
  try {
    const host = req.headers.host;
    if (![`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(host))
      return send(res, 403, { error: "Invalid host." });
    if (
      req.headers.origin &&
      !["http://127.0.0.1:" + PORT, "http://localhost:" + PORT].includes(
        req.headers.origin,
      )
    )
      return send(res, 403, { error: "Cross-origin request rejected." });
    const path = new URL(req.url, `http://127.0.0.1:${PORT}`).pathname;
    if (req.method === "GET" && path === "/")
      return send(
        res,
        200,
        await readFile(new URL("./dist/client.html", import.meta.url), "utf8"),
        "text/html",
      );
    if (req.method === "GET" && path === "/assets/financial-district.webp")
      return send(
        res,
        200,
        await readFile(
          new URL("./assets/financial-district.webp", import.meta.url),
        ),
        "image/webp",
      );
    if (
      req.method === "GET" &&
      /^\/assets\/app-[a-f0-9]{12}\.(js|css)$/.test(path)
    )
      return send(
        res,
        200,
        await readFile(new URL("./public" + path, import.meta.url)),
        path.endsWith(".js") ? "text/javascript" : "text/css",
      );
    if (req.method === "GET" && path === "/api/market") {
      const query = new URL(req.url, `http://127.0.0.1:${PORT}`).searchParams;
      try {
        return send(
          res,
          200,
          await fetchIndianMarket({
            symbols: (query.get("symbols") || "RELIANCE,INFY,TCS").split(","),
            range: query.get("range") || "6mo",
          }),
        );
      } catch (e) {
        return send(res, 503, {
          error: "Market data unavailable: " + e.message,
        });
      }
    }
    if (req.method === "GET" && path === "/api/status") {
      try {
        return send(res, 200, {
          local: true,
          ollama: true,
          models: await models(),
        });
      } catch {
        return send(res, 200, {
          local: true,
          ollama: false,
          models: [],
          message: "Start Ollama to enable local agents.",
        });
      }
    }
    if (req.method === "POST" && path === "/api/research") {
      if (busy)
        return send(res, 409, {
          error:
            "A local research run is already active. Wait for it to finish.",
        });
      const body = await bodyOf(req);
      if (body.mode === "ollama") {
        if (!(await models()).includes(body.model))
          return send(res, 400, { error: "Choose an installed Ollama model." });
      }
      busy = true;
      try {
        if (body.stream) {
          res.writeHead(200, {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          });
          const emit = (value) => {
            if (!res.destroyed) res.write(JSON.stringify(value) + "\n");
          };
          try {
            const data = await analyse(body, generate, (event) =>
              emit({ type: "progress", ...event }),
            );
            emit({ type: "result", data });
          } catch (e) {
            emit({ type: "error", error: e.message });
          }
          return res.end();
        }
        return send(res, 200, await analyse(body, generate));
      } finally {
        busy = false;
      }
    }
    send(res, 404, { error: "Not found" });
  } catch (e) {
    send(res, 400, { error: e.message || "Request failed." });
  }
});
server.requestTimeout = 900000;
server.listen(PORT, "127.0.0.1", () =>
  console.log(
    `SignalDesk Local: http://127.0.0.1:${PORT}\nOllama stays on this computer. Ctrl+C stops the app.`,
  ),
);
