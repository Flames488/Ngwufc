import { describe, expect, it } from "vitest";
import { CLUB_ROSTER, TEAM_A_ROSTER, TEAM_B_ROSTER } from "./roster";

describe("CLUB_ROSTER", () => {
  it("contains 14 unique players with no duplicate Emmanuel", () => {
    expect(CLUB_ROSTER).toHaveLength(14);
    const names = CLUB_ROSTER.map((player) => player.name);
    expect(new Set(names).size).toBe(14);
    expect(names.filter((name) => name === "Emmanuel")).toHaveLength(1);
  });

  it("allocates odd numbers to Team A and even numbers to Team B", () => {
    expect(TEAM_A_ROSTER).toHaveLength(7);
    expect(TEAM_B_ROSTER).toHaveLength(7);
    expect(TEAM_A_ROSTER.every((player) => player.number % 2 === 1)).toBe(true);
    expect(TEAM_B_ROSTER.every((player) => player.number % 2 === 0)).toBe(true);
  });
});
