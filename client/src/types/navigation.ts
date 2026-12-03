export type AppRoute = "home" | "play" | "join" | "roster" | "rules";

export interface NavItem {
  id: AppRoute;
  label: string;
  shortLabel: string;
  hash: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: "home", label: "Home", shortLabel: "Home", hash: "#/" },
  { id: "play", label: "Play Now", shortLabel: "Play", hash: "#/play" },
  { id: "join", label: "Join a Match", shortLabel: "Join", hash: "#/join" },
  { id: "roster", label: "Squad Roster", shortLabel: "Squad", hash: "#/roster" },
  { id: "rules", label: "Match Info", shortLabel: "Rules", hash: "#/rules" },
] as const;

export function parseRouteFromHash(hash: string): AppRoute {
  const normalized = hash.replace(/^#\/?/, "").trim().toLowerCase();
  switch (normalized) {
    case "play":
      return "play";
    case "join":
      return "join";
    case "roster":
      return "roster";
    case "rules":
      return "rules";
    case "":
    case "home":
    default:
      return "home";
  }
}

export function routeToHash(route: AppRoute): string {
  const match = NAV_ITEMS.find((item) => item.id === route);
  return match ? match.hash : "#/";
}
