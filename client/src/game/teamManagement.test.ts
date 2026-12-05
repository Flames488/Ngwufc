import { describe, expect, it } from "vitest";
import { TEAM_A_ROSTER, TEAM_B_ROSTER } from "../data/roster";
import {
  createFairLineup,
  createLineupActors,
  createManualLineup,
  getStartingPosition,
  OUTFIELD_FORMATION,
  PLAYERS_PER_TEAM,
  substitutePlayer,
} from "./teamManagement";

describe("team management", () => {
  it("selects four unique starters, one goalkeeper and a three-player bench fairly", () => {
    const lineup = createFairLineup(TEAM_A_ROSTER, () => 0.42);

    expect(lineup.starters).toHaveLength(PLAYERS_PER_TEAM);
    expect(lineup.substitutes).toHaveLength(3);
    expect(lineup.starters.filter(({ role }) => role === "goalkeeper")).toHaveLength(1);
    expect(
      lineup.starters
        .filter(({ role }) => role !== "goalkeeper")
        .map(({ role }) => role)
    ).toEqual(OUTFIELD_FORMATION);
    expect(
      new Set([
        ...lineup.starters.map(({ player }) => player.number),
        ...lineup.substitutes.map(({ number }) => number),
      ]).size
    ).toBe(TEAM_A_ROSTER.length);
  });

  it("allows manual starter and goalkeeper selection without changing player ratings", () => {
    const selection = createManualLineup(TEAM_B_ROSTER, {
      starterNumbers: [2, 4, 6, 8],
      goalkeeperNumber: 8,
    });

    expect(selection.starters.map(({ player }) => player.number)).toEqual([
      2, 4, 6, 8,
    ]);
    expect(selection.starters.find(({ role }) => role === "goalkeeper")?.player.number)
      .toBe(8);
    expect(selection.starters.every(
      ({ player }) => player.baseRatingLabel === "Equal Base Rating"
    )).toBe(true);
  });

  it("rejects incomplete lineups and goalkeepers outside the selected four", () => {
    expect(() =>
      createManualLineup(TEAM_A_ROSTER, {
        starterNumbers: [1, 3, 5],
        goalkeeperNumber: 1,
      })
    ).toThrow(/exactly 4 starters/);
    expect(() =>
      createManualLineup(TEAM_A_ROSTER, {
        starterNumbers: [1, 3, 5, 7],
        goalkeeperNumber: 11,
      })
    ).toThrow(/one of the selected starters/);
  });

  it("permits manual rolling substitutions only at a stoppage and preserves the role", () => {
    const lineup = createManualLineup(TEAM_A_ROSTER, {
      starterNumbers: [1, 3, 5, 7],
      goalkeeperNumber: 1,
    });

    expect(() => substitutePlayer(lineup, 3, 9, "inPlay")).toThrow(
      /only allowed during a stoppage/
    );
    const substituted = substitutePlayer(lineup, 1, 13, "restartPending");
    expect(substituted.starters[0]).toMatchObject({
      player: { number: 13 },
      role: "goalkeeper",
    });
    expect(substituted.substitutes.map(({ number }) => number)).toContain(1);
    expect(substitutePlayer(substituted, 13, 1, "restartPending").starters[0])
      .toMatchObject({ player: { number: 1 }, role: "goalkeeper" });
  });

  it("places the 1-1-1 outfield line and goalkeeper symmetrically", () => {
    const bounds = { minX: 0, maxX: 960, minY: 0, maxY: 540 };
    const keeperA = getStartingPosition("goalkeeper", "A", bounds);
    const defenderA = getStartingPosition("defender", "A", bounds);
    const forwardB = getStartingPosition("forward", "B", bounds);

    expect(keeperA).toEqual({ x: 38, y: 270 });
    expect(defenderA.x).toBeGreaterThan(keeperA.x);
    expect(forwardB.x).toBeLessThan(960 - keeperA.x);
    expect(forwardB.y).toBe(270);
  });

  it("creates four on-pitch actors for each team from the selected lineups", () => {
    const bounds = { minX: 0, maxX: 960, minY: 0, maxY: 540 };
    const lineups = {
      A: createManualLineup(TEAM_A_ROSTER, {
        starterNumbers: [1, 3, 5, 7],
        goalkeeperNumber: 1,
      }),
      B: createManualLineup(TEAM_B_ROSTER, {
        starterNumbers: [2, 4, 6, 8],
        goalkeeperNumber: 2,
      }),
    };
    const actors = createLineupActors(lineups, bounds);

    expect(actors).toHaveLength(8);
    expect(actors.filter(({ teamId }) => teamId === "A")).toHaveLength(4);
    expect(actors.filter(({ teamId }) => teamId === "B")).toHaveLength(4);
    expect(new Set(actors.map(({ id }) => id)).size).toBe(8);
    expect(actors.filter(({ role }) => role === "goalkeeper")).toHaveLength(2);
  });
});
