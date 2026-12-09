export const PAGE_TITLES = {
  overview: "Overview",
  research: "Research desk",
  court: "Agent desk",
  league: "Forecast League",
  portfolio: "Flight Simulator",
  learn: "Learning Lab",
  data: "Data room",
  sessions: "Saved sessions",
  comparisons: "Comparisons",
  report: "Client report",
  tour: "Guided tour",
  workspace: "Settings",
  about: "About",
};
export const ROUTE_NAMES = {
  overview: "",
  research: "research",
  court: "agents",
  league: "forecasts",
  portfolio: "portfolio",
  learn: "learn",
  workspace: "workspace",
  about: "about",
  data: "data",
  sessions: "sessions",
  comparisons: "comparisons",
  report: "report",
  tour: "tour",
};

export function formatRoute({ tab, activeAgent, selected }) {
  let route = ROUTE_NAMES[tab] || "";
  if (tab === "court") route += "/" + activeAgent;
  if (["research", "court", "league", "portfolio", "learn"].includes(tab))
    route += "?" + new URLSearchParams({ company: selected });
  return route ? "#" + route : "";
}
export function parseRoute(hash, { dataset, selected, activeAgent, agents }) {
  const [path, query = ""] = hash.replace(/^#/, "").split("?"),
    [name, agent] = path.split("/");
  const found = Object.entries(ROUTE_NAMES).find(([, value]) => value === name),
    tab = found ? found[0] : "overview";
  const company = new URLSearchParams(query).get("company");
  return {
    tab,
    activeAgent:
      tab === "court" && agents.includes(agent) ? agent : activeAgent,
    selected: dataset.companies.some((c) => c.id === company)
      ? company
      : selected,
  };
}
