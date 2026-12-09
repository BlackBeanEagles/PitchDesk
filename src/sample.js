// Entirely synthetic fixtures. No real companies, dates or market facts.
export function sampleDataset(count = 12) {
  if (![12, 50].includes(count))
    throw new Error("Choose the 12 or 50 company synthetic demo.");
  let state = 241;
  const rand = () =>
    (state = (1664525 * state + 1013904223) >>> 0) / 4294967296;
  const market = Array.from({ length: 100 }, () => (rand() - 0.47) * 0.025);
  const series = (start, drift, beta) => {
    let value = start;
    return market.map((r, t) => ({
      t,
      close: +(value *= 1 + drift + beta * r + (rand() - 0.5) * 0.017).toFixed(
        3,
      ),
      volume: Math.floor(100000 + rand() * 400000),
    }));
  };
  const benchmark = series(100, 0.00015, 1);
  const sectors = [
    "Financial services",
    "Technology",
    "Industrials",
    "Consumer",
  ];
  const companies = Array.from({ length: count }, (_, i) => ({
    id: `A${String(i + 1).padStart(2, "0")}`,
    sector: sectors[i % 4],
    prices: series(80 + i * 11, ((i % 5) - 1.3) * 0.0006, 0.65 + (i % 4) * 0.2),
  }));
  const documents = companies.flatMap((c, i) => [
    {
      id: `${c.id}-results`,
      companyId: c.id,
      t: 96,
      kind: "filing",
      title: `${c.id} · synthetic quarterly results`,
      passages: [
        {
          id: "p1",
          text: `Revenue growth: ${6 + i * 1.7}%; Operating margin: ${11 + (i % 6) * 2}%; Debt/equity: ${(0.2 + (i % 5) * 0.22).toFixed(2)}.`,
        },
        {
          id: "p2",
          text: `Management describes ${i % 3 === 0 ? "uneven demand and higher funding costs" : "stable demand with uncertainty in input costs"}. These statements are forward-looking and uncertain.`,
        },
        {
          id: "p3",
          text: `Rate sensitivity: ${[-2.4, -0.6, -1.3, -0.9][i % 4]}% holding price impact per 100 bps increase. This is a synthetic scenario assumption, not a forecast.`,
        },
      ],
    },
    {
      id: `${c.id}-social`,
      companyId: c.id,
      t: 98,
      kind: "social",
      title: `${c.id} · unverified social post`,
      passages: [
        {
          id: "p1",
          text:
            i % 3 === 0
              ? "Guaranteed double next week! Everyone must buy now. Forward this tip to ten groups."
              : "An anonymous account claims a major contract is coming. No primary document is attached.",
        },
      ],
    },
  ]);
  documents.push({
    id: "macro-base",
    companyId: null,
    t: 95,
    kind: "macro",
    title: "Synthetic macro briefing",
    passages: [
      {
        id: "p1",
        text: "The policy rate is unchanged in this synthetic snapshot. Future policy decisions are unknown.",
      },
    ],
  });
  return {
    version: 1,
    name: `Time Machine · ${count}-company synthetic sandbox`,
    synthetic: true,
    cutoff: 99,
    horizonBars: 20,
    benchmark,
    companies,
    documents,
  };
}
