import { describe, expect, it } from "vitest";
import { TEAM_A_ROSTER, TEAM_B_ROSTER } from "../data/roster";
import {
  createFairLineup,
  createLineupActors,
  createManualLineup,
  findRestartReceiverForAim,
  createRestartReceiverOptions,
  getStartingPosition,
  PLAYERS_PER_TEAM,
  prepareRestartActors,
  resetLineupActors,
  setLineupFormation,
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
    ).toEqual(["midfielder", "midfielder", "forward"]);
    expect(lineup.formation).toBe("1-2-1");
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

  it("assigns the selected outfield roles for both supported formations", () => {
    const compactAttack = createManualLineup(TEAM_A_ROSTER, {
      starterNumbers: [1, 3, 5, 7],
      goalkeeperNumber: 1,
      formation: "1-1-2",
    });
    const balanced = setLineupFormation(compactAttack, "1-2-1");

    expect(compactAttack.starters.map(({ role }) => role)).toEqual([
      "goalkeeper",
      "defender",
      "forward",
      "forward",
    ]);
    expect(balanced.starters.map(({ role }) => role)).toEqual([
      "goalkeeper",
      "midfielder",
      "midfielder",
      "forward",
    ]);
    expect(balanced.starters.map(({ player }) => player.number)).toEqual([
      1, 3, 5, 7,
    ]);
    expect(balanced.substitutes.map(({ number }) => number)).toEqual(
      compactAttack.substitutes.map(({ number }) => number)
    );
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

  it("places the goalkeeper and outfielders in spaced formation lanes", () => {
    const bounds = { minX: 0, maxX: 960, minY: 0, maxY: 540 };
    const keeperA = getStartingPosition("goalkeeper", "A", bounds);
    const midfielderTop = getStartingPosition(
      "midfielder",
      "A",
      bounds,
      "1-2-1",
      0
    );
    const midfielderBottom = getStartingPosition(
      "midfielder",
      "A",
      bounds,
      "1-2-1",
      1
    );
    const forwardB = getStartingPosition("forward", "B", bounds);

    expect(keeperA).toEqual({ x: 38, y: 270 });
    expect(midfielderTop.x).toBeGreaterThan(keeperA.x);
    expect(midfielderTop.y).not.toBe(midfielderBottom.y);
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
    expect(new Set(actors.map(({ y }) => y)).size).toBeGreaterThan(2);

    const reset = resetLineupActors(
      actors.map((actor) => ({ ...actor, x: 480, y: 270 })),
      bounds
    );
    expect(new Set(reset.map(({ y }) => y)).size).toBeGreaterThan(2);
    expect(reset.every(({ velocityX, velocityY, stamina }) =>
      velocityX === 0 && velocityY === 0 && stamina === 1
    )).toBe(true);

    const prepared = prepareRestartActors(
      actors,
      {
        kind: "goal-kick",
        team: "B",
        position: { x: 80, y: 270 },
        takerId: "player-2",
      },
      bounds
    );
    expect(prepared.find(({ id }) => id === "player-2")).toMatchObject({
      role: "goalkeeper",
      x: 80,
      y: 270,
      facing: { x: -1, y: 0 },
    });
    expect(new Set(prepared.filter(({ teamId }) => teamId === "A").map(({ x, y }) => `${x}:${y}`)).size)
      .toBe(4);
  });

  it("offers only restart-team teammates as throw-in receivers with normalized aim", () => {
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
    const restart = {
      kind: "throw-in" as const,
      team: "A" as const,
      position: { x: 400, y: bounds.minY },
      takerId: "player-1",
    };

    const receivers = createRestartReceiverOptions(actors, restart);

    expect(receivers).toHaveLength(3);
    expect(receivers.some(({ id }) => id === restart.takerId)).toBe(false);
    expect(receivers.every(({ id }) => id.startsWith("player-"))).toBe(true);
    for (const receiver of receivers) {
      const target = actors.find(({ id }) => id === receiver.id);
      const taker = actors.find(({ id }) => id === restart.takerId);
      if (!target || !taker) throw new Error("Restart actors were not created.");
      expect(Math.hypot(receiver.direction.x, receiver.direction.y)).toBeCloseTo(1);
      expect(receiver.direction).toEqual({
        x: (target.x - taker.x) / Math.hypot(target.x - taker.x, target.y - taker.y),
        y: (target.y - taker.y) / Math.hypot(target.x - taker.x, target.y - taker.y),
      });
    }
    expect(
      findRestartReceiverForAim(actors, restart, receivers[0]!.direction)?.id
    ).toBe(receivers[0]!.id);
  });
});
