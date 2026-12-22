export type TeamSide = "A" | "B";

export interface RosterPlayer {
  readonly number: number;
  readonly name: string;
  readonly team: TeamSide;
  readonly baseRatingLabel: "Equal Base Rating";
  readonly permanentRole: "Flexible (No Fixed Starter/Sub)";
}

const RAW_ROSTER: ReadonlyArray<{ number: number; name: string }> = [
  { number: 1, name: "Emmanuel" },
  { number: 2, name: "Ebube" },
  { number: 3, name: "Zelion" },
  { number: 4, name: "Shaggi" },
  { number: 5, name: "Snow" },
  { number: 6, name: "Eze Boi" },
  { number: 7, name: "Chetachi" },
  { number: 8, name: "Sparke" },
  { number: 9, name: "One Man" },
  { number: 10, name: "Attacker" },
  { number: 11, name: "Arinze" },
  { number: 12, name: "Repented" },
  { number: 13, name: "Ify" },
  { number: 14, name: "Mandela" },
];

/**
 * Roster allocation follows Section 8 of the Master Game Brief:
 * odd roster numbers belong to Team A and even numbers belong to Team B.
 * Numbering does not assign position, rating, or starting priority.
 */
export const CLUB_ROSTER: readonly RosterPlayer[] = RAW_ROSTER.map((entry) => ({
  number: entry.number,
  name: entry.name,
  team: entry.number % 2 === 1 ? "A" : "B",
  baseRatingLabel: "Equal Base Rating",
  permanentRole: "Flexible (No Fixed Starter/Sub)",
}));

export const TEAM_A_ROSTER: readonly RosterPlayer[] = CLUB_ROSTER.filter(
  (player) => player.team === "A"
);

export const TEAM_B_ROSTER: readonly RosterPlayer[] = CLUB_ROSTER.filter(
  (player) => player.team === "B"
);
