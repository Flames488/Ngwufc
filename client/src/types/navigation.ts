export type AppRoute = "home" | "game" | "play" | "join" | "roster" | "rules";

export interface NavItem {
  id: AppRoute;
  label: string;
  shortLabel: string;
  hash: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { id: "home", label: "Home", shortLabel: "Home", hash: "#/" },
  { id: "game", label: "Game Home", shortLabel: "Home", hash: "#/game" },
  { id: "play", label: "Play Now", shortLabel: "Play", hash: "#/play" },
  { id: "join", label: "Join a Match", shortLabel: "Join", hash: "#/join" },
  { id: "roster", label: "Squad Roster", shortLabel: "Squad", hash: "#/roster" },
  { id: "rules", label: "Match Info", shortLabel: "Rules", hash: "#/rules" },
] as const;

export const ROUTE_METADATA: Record<AppRoute, { title: string; description: string }> = {
  home: {
    title: "NGWU FC | Football Starts Here",
    description:
      "Enter NGWU FC, a guest-first football game. Explore the current player-control training preview and upcoming game modes.",
  },
  game: {
    title: "NGWU FC | Game Home",
    description:
      "Welcome to NGWU FC. Play the current control-training preview as a guest, with no account required.",
  },
  play: {
    title: "Local Match Setup Preview | NGWU FC",
    description:
      "Preview local match setup and team allocation for NGWU FC. The pitch and AI match are planned for later development.",
  },
  join: {
    title: "Private Match Lobby Preview | NGWU FC",
    description:
      "Preview NGWU FC private room-code creation and validation. Online matches are planned and rooms are not connected yet.",
  },
  roster: {
    title: "Official Squad Roster | NGWU FC",
    description:
      "Browse the NGWU FC official 14-player roster and current Team A and Team B allocations.",
  },
  rules: {
    title: "Match Rules and Open Decisions | NGWU FC",
    description:
      "Review confirmed directions, working concepts, and undecided football rules for NGWU FC.",
  },
};

export function parseRouteFromHash(hash: string): AppRoute {
  const normalized = hash.replace(/^#\/?/, "").trim().toLowerCase().replace(/\/+$/, "");
  switch (normalized) {
    case "play":
      return "play";
    case "join":
      return "join";
    case "game":
      return "game";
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
