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
    status: "Working Concept",
    summary:
      "Current concept uses feet-only play where any eligible player may be selected in goal. Final rule across all modes awaits owner confirmation.",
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
    title: "Final On-Pitch Player Count & Formation",
    status: "Undecided (Open)",
    summary:
      "4 players per side (3 outfield + 1 goalkeeper) is a working design assumption only. Exact count and lineup split will not be locked until confirmed.",
  },
  {
    id: "match-duration",
    title: "Match Duration, Halves & Stoppage Time",
    status: "Undecided (Open)",
    summary:
      "Match length, number of periods, and stoppage-time rules remain open for playtesting and owner approval.",
  },
  {
    id: "substitutions",
    title: "Substitution Limits & Return Policy",
    status: "Undecided (Open)",
    summary:
      "Substitution limits, timing windows, and whether substituted players may re-enter remain undecided.",
  },
  {
    id: "restarts-fouls",
    title: "Kickoff, Restarts, Fouls & Penalties",
    status: "Undecided (Open)",
    summary:
      "Kickoff, throw-ins/kick-ins, corners, goal kicks, fouls, and penalty procedures remain open before Stage 9 implementation.",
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
    description: "A mobile-first community football game is in development.",
    icon: "bolt",
  },
  {
    id: "multiplayer",
    title: "Private 1v1 (Planned)",
    description: "Friend-room online play is planned; the current lobby is a preview.",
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
    description: "Move a player with touch controls; full match actions are planned for later stages.",
    icon: "phone",
  },
];
