import { analyse } from "../src/api.js";
import { fetchIndianMarket } from "../src/market.js";

// Shared research engine, adapted to Vercel's Node request/response interface.
// Hosted deployments intentionally cannot reach a visitor's local Ollama server.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const json = (code, value) => {
    res.statusCode = code;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(value));
  };
  const parsed = new URL(req.url, "https://pitchdesk.invalid");
  const route = String(
    req.query?.path ??
      parsed.searchParams.get("path") ??
      parsed.pathname.replace(/^\/api\/?/, ""),
  ).replace(/^\/+|\/+$/g, "");
  try {
    if (route === "status" && req.method === "GET")
      return json(200, {
        local: false,
        ollama: false,
        models: [],
        message: "Hosted demo uses rules. Run the local app for Ollama.",
      });
    if (route === "market" && req.method === "GET") {
      try {
        return json(
          200,
          await fetchIndianMarket({
            symbols: (
              req.query?.symbols ||
              parsed.searchParams.get("symbols") ||
              "RELIANCE,INFY,TCS"
            ).split(","),
            range:
              req.query?.range || parsed.searchParams.get("range") || "6mo",
          }),
        );
      } catch (e) {
        return json(503, { error: "Market data unavailable: " + e.message });
      }
    }
    if (route !== "research") return json(404, { error: "Not found." });
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST");
      return json(405, { error: "Use POST for research." });
    }
    const origin = req.headers.origin;
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    if (origin && new URL(origin).host !== host)
      return json(403, { error: "Cross-origin request rejected." });
    let body = req.body;
    if (Buffer.isBuffer(body) || typeof body === "string") {
      if (Buffer.byteLength(body) > 4_000_000)
        return json(413, {
          error: "Hosted research requests must be smaller than 4 MB.",
        });
      body = JSON.parse(body.toString());
    } else if (!body) {
      let chunks = [],
        size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 4_000_000)
          return json(413, {
            error: "Hosted research requests must be smaller than 4 MB.",
          });
        chunks.push(chunk);
      }
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    }
    if (Buffer.byteLength(JSON.stringify(body)) > 4_000_000)
      return json(413, {
        error: "Hosted research requests must be smaller than 4 MB.",
      });
    if (body.stream) {
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
      res.flushHeaders?.();
      const emit = (item) => {
        if (!res.destroyed) res.write(JSON.stringify(item) + "\n");
      };
      try {
        emit({
          type: "result",
          data: await analyse(body, undefined, (event) =>
            emit({ type: "progress", ...event }),
          ),
        });
      } catch (e) {
        emit({ type: "error", error: e.message });
      }
      return res.end();
    }
    return json(200, await analyse(body));
  } catch (e) {
    return json(400, { error: e.message || "Research failed." });
  }
}
