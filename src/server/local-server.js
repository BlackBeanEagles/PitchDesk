import http from "node:http";
import { readFile } from "node:fs/promises";
import { analyse } from "../api.js";
import { fetchIndianMarket } from "../market.js";
import { createOllamaClient } from "./ollama.js";
import {
  send,
  readRequestJSON,
  assertOrigin,
  HttpError,
  streamResearch,
} from "./http.js";

const root = new URL("../../", import.meta.url);
export function createLocalServer({
  marketProvider = fetchIndianMarket,
  ollama = createOllamaClient(),
} = {}) {
  let busy = false;
  const server = http.createServer(async (req, res) => {
    try {
      const port = server.address().port,
        host = req.headers.host;
      if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(host))
        throw new HttpError(403, "Invalid host.");
      assertOrigin(req, `http://${host}`);
      const url = new URL(req.url, `http://${host}`),
        path = url.pathname;
      if (req.method === "GET" && path === "/")
        return send(
          res,
          200,
          await readFile(new URL("dist/client.html", root), "utf8"),
          "text/html",
        );
      if (req.method === "GET" && path === "/assets/financial-district.webp")
        return send(
          res,
          200,
          await readFile(new URL("assets/financial-district.webp", root)),
          "image/webp",
        );
      if (
        req.method === "GET" &&
        /^\/assets\/app-[a-f0-9]{12}\.(js|css)$/.test(path)
      )
        return send(
          res,
          200,
          await readFile(new URL("public" + path, root)),
          path.endsWith(".js") ? "text/javascript" : "text/css",
        );
      if (!["/api/market", "/api/status", "/api/research"].includes(path))
        throw new HttpError(404, "Not found.");
      const method = path === "/api/research" ? "POST" : "GET";
      if (req.method !== method) {
        res.setHeader("Allow", method);
        throw new HttpError(405, `Use ${method} for this endpoint.`);
      }
      if (path === "/api/market") {
        try {
          return send(
            res,
            200,
            await marketProvider({
              symbols: (
                url.searchParams.get("symbols") || "RELIANCE,INFY,TCS"
              ).split(","),
              range: url.searchParams.get("range") || "6mo",
            }),
          );
        } catch (e) {
          return send(res, 503, {
            error: "Market data unavailable: " + e.message,
          });
        }
      }
      if (path === "/api/status") {
        try {
          return send(res, 200, {
            local: true,
            ollama: true,
            models: await ollama.models(),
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
      if (busy)
        throw new HttpError(
          409,
          "A local research run is already active. Wait for it to finish.",
        );
      // Reserve before reading or awaiting model discovery; concurrent requests cannot race.
      busy = true;
      try {
        const body = await readRequestJSON(req, 5_000_000);
        if (
          body.mode === "ollama" &&
          !(await ollama.models()).includes(body.model)
        )
          throw new HttpError(400, "Choose an installed Ollama model.");
        if (body.stream)
          return await streamResearch(res, body, analyse, ollama.generate);
        return send(res, 200, await analyse(body, ollama.generate));
      } finally {
        busy = false;
      }
    } catch (e) {
      if (!res.headersSent)
        send(res, e.status || (e.code === "ENOENT" ? 404 : 400), {
          error:
            e.code === "ENOENT" ? "Not found." : e.message || "Request failed.",
        });
      else res.end();
    }
  });
  server.requestTimeout = 900000;
  server.headersTimeout = 15000;
  server.maxHeadersCount = 100;
  return server;
}
