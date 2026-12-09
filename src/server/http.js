export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'",
};

export function send(res, status, value, type = "application/json") {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    "Content-Type": `${type}; charset=utf-8`,
  });
  res.end(type === "application/json" ? JSON.stringify(value) : value);
}

function parseBody(bytes, maxBytes) {
  if (bytes.length > maxBytes)
    throw new HttpError(
      413,
      "Research request exceeds the payload size limit.",
    );
  let body;
  try {
    body = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new HttpError(400, "Provide a valid UTF-8 JSON request.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    throw new HttpError(400, "Research request must be a JSON object.");
  return body;
}

// Decode once after all chunks arrive: UTF-8 characters may straddle chunks.
export async function readRequestJSON(req, maxBytes) {
  if (Number(req.headers["content-length"]) > maxBytes)
    throw new HttpError(
      413,
      "Research request exceeds the payload size limit.",
    );
  if (req.body !== undefined) {
    let bytes;
    try {
      bytes = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.from(
            typeof req.body === "string" ? req.body : JSON.stringify(req.body),
          );
    } catch {
      throw new HttpError(400, "Provide a serialisable JSON request.");
    }
    return parseBody(bytes, maxBytes);
  }
  const bytes = await new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const cleanup = () => {
      req.off("data", data);
      req.off("end", end);
      req.off("error", error);
      req.off("aborted", aborted);
    };
    const error = (e) => {
      cleanup();
      reject(e);
    };
    const aborted = () => error(new HttpError(400, "Request was interrupted."));
    const data = (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        cleanup();
        req.resume();
        reject(
          new HttpError(
            413,
            "Research request exceeds the payload size limit.",
          ),
        );
      } else chunks.push(chunk);
    };
    const end = () => {
      cleanup();
      resolve(Buffer.concat(chunks));
    };
    req.on("data", data);
    req.once("end", end);
    req.once("error", error);
    req.once("aborted", aborted);
  });
  return parseBody(bytes, maxBytes);
}

export function assertOrigin(req, expectedOrigin) {
  const origin = req.headers.origin;
  if (!origin) return;
  let valid = false;
  try {
    valid =
      new URL(origin).origin === expectedOrigin &&
      new URL(origin).pathname === "/";
  } catch {
    /* Invalid origins are rejected, never treated as absent. */
  }
  if (!valid) throw new HttpError(403, "Cross-origin request rejected.");
}

export async function streamResearch(res, body, analyse, generate) {
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/x-ndjson; charset=utf-8",
  });
  res.flushHeaders?.();
  const emit = (item) => {
    if (!res.destroyed) res.write(JSON.stringify(item) + "\n");
  };
  try {
    emit({
      type: "result",
      data: await analyse(body, generate, (event) =>
        emit({ type: "progress", ...event }),
      ),
    });
  } catch (e) {
    emit({ type: "error", error: e.message || "Research failed." });
  } finally {
    res.end();
  }
}
