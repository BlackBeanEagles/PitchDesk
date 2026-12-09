import { validateDataset } from "./engine.js";
import { MARKET_CATALOG } from "./market-info.js";
import sourceArchive from "../data/company-sources.json" with { type: "json" };

const TTL = 300000,
  MAX_BYTES = 2_000_000;
const marketCache = new Map(),
  marketInflight = new Map();
const decodeEntities = (s) =>
  s
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, n) => {
      const v =
        n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n);
      return v > 0 && v <= 0x10ffff ? String.fromCodePoint(v) : " ";
    })
    .replace(
      /&(nbsp|amp|quot|apos|lt|gt|ndash|mdash|rsquo|lsquo|rdquo|ldquo|hellip);/g,
      (_, n) =>
        ({
          nbsp: " ",
          amp: "&",
          quot: '"',
          apos: "'",
          lt: "<",
          gt: ">",
          ndash: "–",
          mdash: "—",
          rsquo: "’",
          lsquo: "‘",
          rdquo: "”",
          ldquo: "“",
          hellip: "…",
        })[n],
    );
export const sourceText = (s) =>
  decodeEntities(
    s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]*>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
async function fetchText(url, fetcher = fetch) {
  const r = await fetcher(url, {
    headers: {
      "User-Agent": "PitchDesk/1.0 (educational research)",
      Accept: "application/json,text/html,application/rss+xml",
    },
    signal: AbortSignal.timeout(7000),
    redirect: "error",
  });
  if (!r.ok) throw new Error(`Provider returned HTTP ${r.status}`);
  if (Number(r.headers.get("content-length")) > MAX_BYTES)
    throw new Error("Provider response exceeds size limit.");
  const reader = r.body.getReader(),
    chunks = [];
  let bytes = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      bytes += part.value.length;
      if (bytes > MAX_BYTES)
        throw new Error("Provider response exceeds size limit.");
      chunks.push(part.value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const merged = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(merged);
}
export function parseYahooChart(raw, expected) {
  const result = raw?.chart?.result?.[0];
  if (raw?.chart?.error || !result || result.meta?.symbol !== expected)
    throw new Error(`Missing or mismatched chart for ${expected}.`);
  if (result.meta.currency !== "INR")
    throw new Error(`${expected}: expected INR market data.`);
  const q = result.indicators?.quote?.[0],
    seen = new Set(),
    bars = [];
  for (let i = 0; i < (result.timestamp || []).length; i++) {
    const time = result.timestamp[i],
      close = q?.close?.[i],
      volume = q?.volume?.[i];
    if (!Number.isInteger(time) || !Number.isFinite(close) || close <= 0)
      continue;
    const date = new Date(time * 1000).toISOString(),
      day = date.slice(0, 10);
    if (seen.has(day)) throw new Error(`${expected}: duplicate market date.`);
    seen.add(day);
    bars.push({
      day,
      date,
      close,
      volume: Number.isFinite(volume) && volume >= 0 ? volume : 0,
    });
  }
  bars.sort((a, b) => a.day.localeCompare(b.day));
  if (bars.length < 25)
    throw new Error(`${expected}: insufficient daily history.`);
  return {
    bars,
    marketTime: Number.isFinite(result.meta.regularMarketTime)
      ? new Date(result.meta.regularMarketTime * 1000).toISOString()
      : null,
  };
}
export function extractOfficialPassages(html) {
  const cleaned = html.replace(
    /<(script|style|nav|header|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi,
    "",
  );
  const result = [];
  let remaining = 150,
    p = 0,
    row = 0;
  for (const match of cleaned.matchAll(/<(p|tr)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const tag = match[1].toLowerCase(),
      index = tag === "p" ? ++p : ++row,
      text = sourceText(match[2]);
    if (
      text.length < 35 ||
      !/\b(revenues?|profits?|income|growth|margins?|cash flow|quarter(?:ly)?|balance.sheet|debt|outlook)\b/i.test(
        text,
      )
    )
      continue;
    if (/privacy|cookie|chatbot|sign up|subscribe/i.test(text)) continue;
    const words = text.split(/\s+/),
      quote = words.slice(0, remaining).join(" ");
    if (!quote) break;
    result.push({
      id: `${tag}-${index}`,
      text: quote,
      locator: `${tag === "p" ? "Paragraph" : "Table row"} ${index} in extracted main content${words.length > remaining ? " (excerpt)" : ""}`,
    });
    remaining -= Math.min(words.length, remaining);
    if (remaining < 12 || result.length === 4) break;
  }
  if (!result.length)
    throw new Error("No readable financial passages found on official page.");
  return result;
}
export function parseNewsRSS(xml, companyId, t, retrievedAt) {
  const docs = [];
  for (const match of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const get = (tag) =>
      sourceText(
        match[1].match(
          new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"),
        )?.[1] || "",
      );
    const title = get("title"),
      url = get("link"),
      published = get("pubDate");
    if (!title || !url.startsWith("https://")) continue;
    const publishedAt = Number.isFinite(Date.parse(published))
      ? new Date(published).toISOString()
      : null;
    if (publishedAt && publishedAt > retrievedAt) continue;
    docs.push({
      id: `news-${companyId}-${docs.length + 1}`,
      companyId,
      t,
      kind: "news",
      title,
      source: {
        provider: "Yahoo Finance news RSS",
        url,
        retrievedAt,
        ...(publishedAt ? { publishedAt } : {}),
      },
      passages: [
        {
          id: "headline",
          text: title,
          locator: "RSS item title · headline only; article not verified",
        },
      ],
    });
    if (docs.length === 3) break;
  }
  return docs;
}
export async function fetchIndianMarket(
  { symbols = ["RELIANCE", "INFY", "TCS"], range = "6mo" } = {},
  fetcher = fetch,
) {
  if (
    !Array.isArray(symbols) ||
    symbols.length < 1 ||
    symbols.length > 3 ||
    new Set(symbols).size !== symbols.length ||
    symbols.some((id) => !MARKET_CATALOG.some((c) => c.id === id))
  )
    throw new Error("Choose 1–3 supported NSE symbols: RELIANCE, INFY, TCS.");
  if (!["6mo", "1y"].includes(range))
    throw new Error("Choose a 6mo or 1y history range.");
  const key = symbols.slice().sort().join(",") + ":" + range,
    now = Date.now();
  if (
    fetcher === fetch &&
    marketCache.has(key) &&
    now - marketCache.get(key).savedAt < TTL
  )
    return structuredClone(marketCache.get(key).data);
  if (fetcher === fetch && marketInflight.has(key))
    return structuredClone(await marketInflight.get(key));
  const work = async () => {
    const fetchedAt = new Date().toISOString(),
      chosen = MARKET_CATALOG.filter((c) => symbols.includes(c.id)),
      warnings = [];
    const chartURL = (symbol) =>
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`;
    const chart = async (symbol) =>
      parseYahooChart(
        JSON.parse(await fetchText(chartURL(symbol), fetcher)),
        symbol,
      );
    const [bench, ...prices] = await Promise.all(
      ["^NSEI", ...chosen.map((c) => c.symbol)].map(chart),
    );
    const timeline = new Map(bench.bars.map((b, i) => [b.day, i])),
      benchmark = bench.bars.map((b, t) => ({
        t,
        date: b.date,
        close: b.close,
        volume: b.volume,
      })),
      cutoff = benchmark.length - 1;
    const companies = chosen.map((c, i) => ({
      id: c.id,
      name: c.name,
      symbol: c.symbol,
      exchange: "NSE",
      sector: c.sector,
      prices: prices[i].bars
        .filter((b) => timeline.has(b.day))
        .map((b) => ({
          t: timeline.get(b.day),
          date: b.date,
          close: b.close,
          volume: b.volume,
        })),
      priceSource: {
        provider: "Yahoo Finance chart API",
        url: chartURL(c.symbol),
        retrievedAt: fetchedAt,
        marketTime: prices[i].marketTime || prices[i].bars.at(-1).date,
      },
    }));
    if (companies.some((c) => c.prices.length < 25))
      throw new Error("Insufficient shared company and benchmark dates.");
    const documents = (
      await Promise.all(
        chosen.map(async (c) => {
          const docs = [];
          const responses = await Promise.allSettled([
            fetchText(c.officialURL, fetcher),
            fetchText(
              `https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(c.symbol)}&region=IN&lang=en-IN`,
              fetcher,
            ),
          ]);
          if (responses[0].status === "fulfilled") {
            try {
              docs.push({
                id: `official-${c.id}`,
                companyId: c.id,
                t: cutoff,
                kind: "company",
                title: c.officialTitle,
                source: {
                  provider: new URL(c.officialURL).hostname,
                  url: c.officialURL,
                  retrievedAt: fetchedAt,
                },
                passages: extractOfficialPassages(responses[0].value),
              });
            } catch (e) {
              warnings.push(`${c.id} official page: ${e.message}`);
            }
          } else
            warnings.push(
              `${c.id} official page unavailable: ${responses[0].reason.message}`,
            );
          if (responses[1].status === "fulfilled")
            docs.push(
              ...parseNewsRSS(responses[1].value, c.id, cutoff, fetchedAt),
            );
          else
            warnings.push(
              `${c.id} news feed unavailable: ${responses[1].reason.message}`,
            );
          if (!docs.some((d) => d.kind === "company")) {
            const archived = sourceArchive.documents.find(
              (d) => d.companyId === c.id && d.source.url === c.officialURL,
            );
            if (archived) {
              docs.push({
                ...structuredClone(archived),
                t: cutoff,
                title: c.officialTitle + " · archived excerpt",
                source: { ...archived.source, archived: true },
              });
              warnings.push(
                `${c.id}: using archived official-page excerpts retrieved ${archived.source.retrievedAt}. Check the original page for newer information.`,
              );
            }
          }
          return docs;
        }),
      )
    ).flat();
    const d = validateDataset({
      version: 1,
      name: "Indian market · fetched daily research snapshot",
      synthetic: false,
      cutoff,
      horizonBars: 20,
      benchmark,
      companies,
      documents,
      market: {
        provider: "Yahoo Finance",
        fetchedAt,
        lastBarAt: benchmark.at(-1).date,
        interval: "1d",
        timezone: "Asia/Kolkata",
        benchmarkName: "NIFTY 50",
        benchmarkSymbol: "^NSEI",
        benchmarkSource: {
          provider: "Yahoo Finance chart API",
          url: chartURL("^NSEI"),
          retrievedAt: fetchedAt,
          marketTime: bench.marketTime || benchmark.at(-1).date,
        },
        warnings,
      },
    });
    if (fetcher === fetch)
      marketCache.set(key, { savedAt: Date.now(), data: d });
    return d;
  };
  const promise = work();
  if (fetcher === fetch) marketInflight.set(key, promise);
  try {
    return structuredClone(await promise);
  } finally {
    if (fetcher === fetch) marketInflight.delete(key);
  }
}
