// Canonical data validation is independent of research and inference.
const finite = (x) => typeof x === "number" && Number.isFinite(x);
const text = (x, n = 8000) => (typeof x === "string" ? x.slice(0, n) : "");
const fail = (message) => {
  throw new Error(message);
};
export function validateSource(raw) {
  if (!raw || typeof raw.url !== "string" || raw.url.length > 2000)
    fail("Source needs an HTTPS URL.");
  let url;
  try {
    url = new URL(raw.url);
  } catch {
    fail("Invalid source URL.");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hostname === "localhost" ||
    /^(127\.|10\.|192\.168\.|169\.254\.)/.test(url.hostname) ||
    url.hostname.includes(":") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(url.hostname)
  )
    fail("Source must be a public HTTPS URL.");
  const result = {
    provider: text(raw.provider, 100) || url.hostname,
    url: url.href,
    ...(raw.archived === true ? { archived: true } : {}),
  };
  for (const key of ["retrievedAt", "publishedAt", "marketTime"])
    if (raw[key] !== undefined) {
      if (
        typeof raw[key] !== "string" ||
        !Number.isFinite(Date.parse(raw[key]))
      )
        fail(`Invalid source timestamp: ${key}.`);
      result[key] = new Date(raw[key]).toISOString();
    }
  if (!result.retrievedAt) fail("Source retrieval time is required.");
  return result;
}
export function validateDataset(raw) {
  if (
    !raw ||
    raw.version !== 1 ||
    !Number.isInteger(raw.cutoff) ||
    raw.cutoff < 1
  )
    fail("Expected dataset version 1 and integer cutoff >= 1.");
  if (
    !Number.isInteger(raw.horizonBars) ||
    raw.horizonBars < 1 ||
    raw.horizonBars > 60
  )
    fail("horizonBars must be an integer from 1 to 60.");
  if (
    !Array.isArray(raw.companies) ||
    !raw.companies.length ||
    raw.companies.length > 100
  )
    fail("Provide 1–100 companies.");
  let excluded =
    Number.isInteger(raw.excluded) && raw.excluded >= 0 ? raw.excluded : 0;
  const cleanPrices = (arr, label) => {
    if (!Array.isArray(arr) || arr.length > 3000)
      fail(`${label}: expected up to 3000 price bars.`);
    const seen = new Set();
    const out = arr
      .map((p) => {
        if (
          !Number.isInteger(p.t) ||
          p.t < 0 ||
          !finite(p.close) ||
          p.close <= 0 ||
          p.close > 1e12 ||
          (p.volume !== undefined && (!finite(p.volume) || p.volume < 0))
        )
          fail(`${label}: invalid price bar.`);
        if (seen.has(p.t)) fail(`${label}: duplicate bar ${p.t}.`);
        seen.add(p.t);
        if (
          p.date !== undefined &&
          (typeof p.date !== "string" || !Number.isFinite(Date.parse(p.date)))
        )
          fail(`${label}: invalid market date.`);
        return {
          t: p.t,
          close: p.close,
          volume: p.volume ?? 0,
          ...(p.date !== undefined
            ? { date: new Date(p.date).toISOString() }
            : {}),
        };
      })
      .filter((p) => {
        if (p.t > raw.cutoff) {
          excluded++;
          return false;
        }
        return true;
      })
      .sort((a, b) => a.t - b.t);
    if (out.length < 2)
      fail(`${label}: at least two pre-cutoff bars are required.`);
    return out;
  };
  const ids = new Set();
  const companies = raw.companies.map((c) => {
    if (
      typeof c.id !== "string" ||
      !/^[A-Za-z0-9_-]{1,40}$/.test(c.id) ||
      ids.has(c.id)
    )
      fail("Company IDs must be unique safe codes.");
    ids.add(c.id);
    return {
      id: c.id,
      sector: text(c.sector, 80) || "Unspecified",
      prices: cleanPrices(c.prices, c.id),
      ...(c.name ? { name: text(c.name, 160) } : {}),
      ...(c.symbol ? { symbol: text(c.symbol, 40) } : {}),
      ...(c.exchange ? { exchange: text(c.exchange, 30) } : {}),
      ...(c.priceSource ? { priceSource: validateSource(c.priceSource) } : {}),
    };
  });
  const benchmark = cleanPrices(raw.benchmark, "Benchmark"),
    docIds = new Set();
  if (!Array.isArray(raw.documents) || raw.documents.length > 2000)
    fail("Expected up to 2000 documents.");
  const documents = raw.documents
    .map((d) => {
      if (
        typeof d.id !== "string" ||
        !/^[A-Za-z0-9_-]{1,80}$/.test(d.id) ||
        /^(event-|prices-)/.test(d.id) ||
        docIds.has(d.id)
      )
        fail(
          "Document IDs must be unique safe codes; event- and prices- are reserved.",
        );
      docIds.add(d.id);
      if (d.companyId !== null && !ids.has(d.companyId))
        fail(`Unknown company for document ${d.id}.`);
      if (!Number.isInteger(d.t) || d.t < 0)
        fail(`Invalid document time: ${d.id}.`);
      if (
        !["filing", "exchange", "macro", "company", "news", "social"].includes(
          d.kind,
        )
      )
        fail(`Unsupported document kind: ${d.id}.`);
      if (
        !Array.isArray(d.passages) ||
        !d.passages.length ||
        d.passages.length > 100
      )
        fail(`Expected 1–100 passages: ${d.id}.`);
      const pids = new Set();
      const passages = d.passages.map((p) => {
        if (
          typeof p.id !== "string" ||
          !/^[A-Za-z0-9_-]{1,40}$/.test(p.id) ||
          pids.has(p.id) ||
          typeof p.text !== "string" ||
          !p.text.trim() ||
          p.text.length > 8000
        )
          fail(`Invalid passage in ${d.id}.`);
        pids.add(p.id);
        return {
          id: p.id,
          text: p.text,
          ...(p.locator ? { locator: text(p.locator, 200) } : {}),
        };
      });
      return {
        id: d.id,
        companyId: d.companyId,
        t: d.t,
        kind: d.kind,
        title: text(d.title, 180) || d.id,
        passages,
        ...(d.source ? { source: validateSource(d.source) } : {}),
      };
    })
    .filter((d) => {
      if (d.t > raw.cutoff) {
        excluded++;
        return false;
      }
      return true;
    });
  let market;
  if (raw.market) {
    const m = raw.market;
    if (raw.synthetic === true)
      fail("Synthetic data cannot carry real-market metadata.");
    if (
      m.interval !== "1d" ||
      typeof m.fetchedAt !== "string" ||
      typeof m.lastBarAt !== "string" ||
      !Number.isFinite(Date.parse(m.fetchedAt)) ||
      !Number.isFinite(Date.parse(m.lastBarAt))
    )
      fail("Invalid market snapshot timestamps or interval.");
    if (
      companies.some(
        (c) =>
          !c.name ||
          !c.symbol ||
          !c.priceSource ||
          c.prices.some((b) => !b.date),
      ) ||
      benchmark.some((b) => !b.date)
    )
      fail(
        "Real-market snapshots require company identity, sources and dated bars.",
      );
    const fetchedAt = new Date(m.fetchedAt).toISOString();
    if (
      new Date(m.lastBarAt).toISOString() !== benchmark.at(-1).date ||
      benchmark.at(-1).date > fetchedAt
    )
      fail(
        "Latest market timestamp must match the last supplied benchmark bar and precede retrieval.",
      );
    const benchmarkDates = new Map(
      benchmark.map((b) => [b.t, b.date.slice(0, 10)]),
    );
    for (const series of [benchmark, ...companies.map((c) => c.prices)]) {
      if (
        series.some(
          (b, i) =>
            b.date > fetchedAt ||
            (i > 0 && b.date.slice(0, 10) <= series[i - 1].date.slice(0, 10)),
        )
      )
        fail(
          "Market dates must be chronological, unique daily bars before retrieval.",
        );
    }
    if (
      companies.some((c) =>
        c.prices.some((b) => benchmarkDates.get(b.t) !== b.date.slice(0, 10)),
      )
    )
      fail("Company and benchmark trading dates must align.");
    market = {
      provider: text(m.provider, 80),
      fetchedAt: new Date(m.fetchedAt).toISOString(),
      lastBarAt: new Date(m.lastBarAt).toISOString(),
      interval: "1d",
      timezone: "Asia/Kolkata",
      benchmarkName: text(m.benchmarkName, 80),
      benchmarkSymbol: text(m.benchmarkSymbol, 40),
      benchmarkSource: validateSource(m.benchmarkSource),
      warnings: Array.isArray(m.warnings)
        ? m.warnings.slice(0, 15).map((w) => text(w, 300))
        : [],
    };
  }
  return {
    version: 1,
    name: text(raw.name, 120) || "Imported market snapshot",
    synthetic: raw.synthetic === true,
    cutoff: raw.cutoff,
    horizonBars: raw.horizonBars,
    companies,
    benchmark,
    documents,
    excluded,
    ...(market ? { market } : {}),
  };
}
