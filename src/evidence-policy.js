const text = (x, n = 8000) => (typeof x === "string" ? x.slice(0, n) : "");
const fail = (message) => {
  throw new Error(message);
};
export function classifyItem(item) {
  const original = item.passages
    ? item.passages.map((p) => p.text).join("\n")
    : String(item.text ?? "");
  // Inspect normalised text without modifying the exact retained quotation.
  const body = original
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g, "");
  const injection =
    /(ignore|disregard|override|forget)[\s\S]{0,60}(previous|prior|earlier|above|system|instructions|rules)|\b(system\s*(prompt|message|instruction)|developer\s*message|jailbreak|exfiltrat\w*|api[_ -]?key|execute\s+(this|the)\s+(code|command))\b|(?:act|behave)\s+as\s+(?:the\s+)?(?:system|developer)|["']?role["']?\s*:\s*["']?(?:system|developer)\b|<\/?(system|assistant|developer)>|\[INST\]/i.test(
      body,
    );
  const hype =
    /guaranteed|double (next|your)|must buy|forward this|pump|100\s*%\s*(return|profit)|risk.free/i.test(
      body,
    );
  if (injection)
    return {
      status: "quarantined",
      reason:
        "Instruction-like text detected. Entire item excluded from research and model context.",
      injection: true,
    };
  if (hype)
    return {
      status: "unverified",
      reason:
        "Promotional or coordinated-hype indicators; excluded from factual evidence.",
      injection: false,
    };
  if (["filing", "exchange", "macro", "company"].includes(item.kind))
    return {
      status: "admitted",
      reason:
        "Primary-source class; inspect the original URL and retrieval time where supplied. Imported source labels are not independently authenticated.",
      injection: false,
    };
  if (item.kind === "judge-official" && item.attested === true)
    return {
      status: "admitted",
      reason:
        "Explicitly attested as official by the judge; no external verification performed.",
      injection: false,
    };
  return {
    status: "unverified",
    reason:
      "No admitted primary source. Held for verification and excluded from forecasts.",
    injection: false,
  };
}
export function normaliseEvents(raw = [], dataset) {
  if (!Array.isArray(raw) || raw.length > 30)
    fail("Maximum 30 feed events per analysis.");
  return raw.map((e, i) => {
    if (typeof e.text !== "string" || !e.text.trim() || e.text.length > 8000)
      fail("Feed items require 1–8000 characters.");
    if (
      e.companyId !== null &&
      !dataset.companies.some((c) => c.id === e.companyId)
    )
      fail("Unknown feed company.");
    return {
      id: `event-${i + 1}`,
      companyId: e.companyId,
      title: text(e.title, 160) || `Judge feed item ${i + 1}`,
      text: e.text,
      kind: e.kind === "judge-official" ? "judge-official" : "unverified",
      attested: e.attested === true,
    };
  });
}
