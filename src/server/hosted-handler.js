import { analyse } from "../api.js";
import { fetchIndianMarket } from "../market.js";
import {
  send,
  readRequestJSON,
  assertOrigin,
  HttpError,
  streamResearch,
} from "./http.js";

export function createHostedHandler({
  marketProvider = fetchIndianMarket,
} = {}) {
  return async function handler(req, res) {
    try {
      const parsed = new URL(req.url, "https://pitchdesk.invalid");
      const route = String(
        req.query?.path ??
          parsed.searchParams.get("path") ??
          parsed.pathname.replace(/^\/api\/?/, ""),
      ).replace(/^\/+|\/+$/g, "");
      if (!["status", "market", "research"].includes(route))
        throw new HttpError(404, "Not found.");
      const method = route === "research" ? "POST" : "GET";
      if (req.method !== method) {
        res.setHeader("Allow", method);
        throw new HttpError(405, `Use ${method} for this endpoint.`);
      }
      const host = req.headers["x-forwarded-host"] || req.headers.host;
      assertOrigin(req, `https://${host}`);
      if (route === "status")
        return send(res, 200, {
          local: false,
          ollama: false,
          models: [],
          message: "Hosted demo uses rules. Run the local app for Ollama.",
        });
      if (route === "market") {
        try {
          return send(
            res,
            200,
            await marketProvider({
              symbols: String(
                req.query?.symbols ||
                  parsed.searchParams.get("symbols") ||
                  "RELIANCE,INFY,TCS",
              ).split(","),
              range:
                req.query?.range || parsed.searchParams.get("range") || "6mo",
            }),
          );
        } catch (e) {
          return send(res, 503, {
            error: "Market data unavailable: " + e.message,
          });
        }
      }
      const body = await readRequestJSON(req, 4_000_000);
      if (body.stream) return await streamResearch(res, body, analyse);
      return send(res, 200, await analyse(body));
    } catch (e) {
      if (!res.headersSent)
        send(res, e.status || 400, { error: e.message || "Research failed." });
      else res.end();
    }
  };
}
