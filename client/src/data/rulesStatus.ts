export interface RuleItem {
  readonly id: string;
  readonly title: string;
  readonly status: "Confirmed Direction" | "Working Concept" | "Undecided (Open)";
  readonly summary: string;
}

export const MATCH_RULES_OVERVIEW: readonly RuleItem[] = [
  {
    id: "roster-allocation",
    title: "14-Player Club Allocation",
    status: "Confirmed Direction",
    summary:
      "Odd roster numbers play for Team A and even numbers play for Team B. All 14 players begin with equal base ratings and no permanent starter or substitute status.",
  },
  {
    id: "goalkeeper-feet-only",
    title: "Goalkeeper Handling Policy",
    status: "Confirmed Direction",
    summary:
      "Goalkeepers play with their feet only. Any eligible rostered player may be selected in goal.",
  },
  {
    id: "pitch-and-goals",
    title: "Compact Community Pitch & Small Goals",
    status: "Working Concept",
    summary:
      "Top-down 2D sand/community pitch inspired by Ngwu FC's local environment with small netted goals (reference ~4ft x 3ft).",
  },
  {
    id: "on-pitch-count",
    title: "4v4 On-Pitch Count & Formation",
    status: "Confirmed Direction",
    summary:
      "Four players per side is confirmed: three outfield players and one goalkeeper. The local match uses a flexible 1-1-1 outfield shape; player roles are assigned per match, never permanently.",
  },
  {
    id: "match-duration",
    title: "Match Duration, Halves & Stoppage Time",
    status: "Undecided (Open)",
    summary:
      "The match displays elapsed time and can be ended manually. Periods, target duration, and stoppage time remain open; no automatic full-time limit is applied.",
  },
  {
    id: "substitutions",
    title: "Manual Rolling Substitutions",
    status: "Working Concept",
    summary:
      "Substitutions are always manual, available only during kickoff or another restart stoppage, unlimited, and rolling: substituted players return to the bench and may re-enter.",
  },
  {
    id: "restarts-fouls",
    title: "Kickoff, Restarts, Fouls & Penalties",
    status: "Working Concept",
    summary:
      "Kickoffs follow goals; sidelines use kick-ins; end-line exits award corners when a defender touched last and goal kicks otherwise. Fouls and penalties are disabled in this prototype pending playtesting.",
  },
];

export interface FeatureHighlight {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly icon: "bolt" | "users" | "trophy" | "phone";
}

export const HOME_FEATURES: readonly FeatureHighlight[] = [
  {
    id: "fast-paced",
    title: "Small-Sided Football",
    description: "Play the local 4v4 match as a guest, with no account required.",
    icon: "bolt",
  },
  {
    id: "multiplayer",
    title: "Private 1v1 Online Match",
    description:
      "Guests can create or join private 4v4 rooms. Server-authoritative matches are available; two-device and weak-network verification remains outstanding.",
    icon: "users",
  },
  {
    id: "fair-competition",
    title: "Official Club Roster",
    description: "Browse the 14-player squad and its current team allocations.",
    icon: "trophy",
  },
  {
    id: "play-anywhere",
    title: "Mobile-First Design",
    description: "Use keyboard or touch controls for local training and 4v4 gameplay.",
    icon: "phone",
  },
];
