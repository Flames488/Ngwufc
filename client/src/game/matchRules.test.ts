import { describe, expect, it } from "vitest";
import {
  createFootballEngineState,
  type FootballActor,
  type FootballEvent,
} from "./footballEngine";
import {
  advanceMatchClock,
  applyMatchEvents,
  createMatchState,
  finishMatch,
  formatMatchClock,
  startMatchRestart,
} from "./matchRules";

const bounds = { minX: 0, maxX: 960, minY: 0, maxY: 540 };
const actors: FootballActor[] = [
  { id: "home-keeper", teamId: "A", role: "goalkeeper", x: 80, y: 270, radius: 28, facing: { x: 1, y: 0 } },
  { id: "home-forward", teamId: "A", role: "forward", x: 200, y: 200, radius: 28, facing: { x: 1, y: 0 } },
  { id: "away-keeper", teamId: "B", role: "goalkeeper", x: 880, y: 270, radius: 28, facing: { x: -1, y: 0 } },
  { id: "away-midfielder", teamId: "B", role: "midfielder", x: 700, y: 300, radius: 28, facing: { x: -1, y: 0 } },
];

function outEvent(
  side: "left" | "right" | "top" | "bottom",
  position: { x: number; y: number }
): FootballEvent {
  return { type: "ball-out", side, position };
}

describe("match rules", () => {
  it("starts with a kickoff and tracks elapsed time without imposing a match duration", () => {
    const kickoff = createMatchState("A", bounds);
    expect(kickoff).toMatchObject({
      phase: "restartPending",
      score: { A: 0, B: 0 },
      restart: { kind: "kickoff", team: "A", position: { x: 480, y: 270 } },
      restartCountdownSeconds: 3,
    });

    const countdown = advanceMatchClock(kickoff, 2.5);
    expect(countdown.phase).toBe("restartPending");
    expect(countdown.restartCountdownSeconds).toBeCloseTo(0.5);

    const live = advanceMatchClock(countdown, 0.5);
    expect(live.phase).toBe("inPlay");
    const elapsed = advanceMatchClock(live, 65.8);
    expect(elapsed.elapsedSeconds).toBeCloseTo(65.8);
    expect(formatMatchClock(elapsed.elapsedSeconds)).toBe("01:05");
    expect(advanceMatchClock(kickoff, 5)).toMatchObject({
      phase: "inPlay",
      restart: null,
      elapsedSeconds: 0,
    });
  });

  it("scores once, pauses the clock, then automatically gives kickoff to the conceding team", () => {
    const state = startMatchRestart(createMatchState("A", bounds));
    const goalBall = {
      ...createFootballEngineState().ball,
      status: "goal" as const,
      lastTouchTeamId: "B",
    };
    const goal: FootballEvent = {
      type: "goal-detected",
      goalId: "right-goal",
      side: "right",
      lastTouchTeamId: "B",
      position: { x: 960, y: 270 },
    };

    const result = applyMatchEvents(state, [goal], goalBall, bounds, actors);
    expect(result).toMatchObject({
      phase: "restartPending",
      score: { A: 1, B: 0 },
      restart: { kind: "kickoff", team: "B", position: { x: 480, y: 270 } },
      restartCountdownSeconds: 3,
    });
    expect(
      applyMatchEvents(result, [goal], goalBall, bounds, actors).score
    ).toEqual({ A: 1, B: 0 });

    const paused = advanceMatchClock(result, 2);
    expect(paused.phase).toBe("restartPending");
    expect(paused.elapsedSeconds).toBe(state.elapsedSeconds);
    const resumed = advanceMatchClock(paused, 1);
    expect(resumed.phase).toBe("inPlay");
    expect(resumed.restart).toBeNull();
    expect(resumed.elapsedSeconds).toBe(state.elapsedSeconds);
  });

  it("awards a throw-in to the team that did not touch the ball last", () => {
    const state = startMatchRestart(createMatchState("A", bounds));
    const ball = { ...createFootballEngineState().ball, lastTouchTeamId: "A" };
    const result = applyMatchEvents(
      state,
      [outEvent("top", { x: 120, y: -4 })],
      ball,
      bounds,
      actors
    );

    expect(result.restart).toMatchObject({
      kind: "throw-in",
      team: "B",
      takerId: "away-midfielder",
      position: { x: 120, y: bounds.minY },
    });
    expect(result.restartCountdownSeconds).toBeGreaterThan(0);
  });

  it("awards bottom touchline throw-ins to the opposite team with a restart taker", () => {
    const state = startMatchRestart(createMatchState("A", bounds));
    const result = applyMatchEvents(
      state,
      [outEvent("bottom", { x: 840, y: 544 })],
      { ...createFootballEngineState().ball, lastTouchTeamId: "B" },
      bounds,
      actors
    );

    expect(result.restart).toMatchObject({
      kind: "throw-in",
      team: "A",
      takerId: "home-forward",
      position: { x: 840, y: bounds.maxY },
    });
  });

  it("assigns corners to an attacker and goal kicks to the defending goalkeeper", () => {
    const state = startMatchRestart(createMatchState("A", bounds));
    const defenderTouched = {
      ...createFootballEngineState().ball,
      lastTouchTeamId: "B",
    };
    const corner = applyMatchEvents(
      state,
      [outEvent("right", { x: 964, y: 40 })],
      defenderTouched,
      bounds,
      actors
    );
    expect(corner.restart).toMatchObject({
      kind: "corner",
      team: "A",
      takerId: "home-forward",
      position: { x: bounds.maxX, y: bounds.minY },
    });

    const attackerTouched = { ...defenderTouched, lastTouchTeamId: "A" };
    const goalKick = applyMatchEvents(
      state,
      [outEvent("right", { x: 964, y: 40 })],
      attackerTouched,
      bounds,
      actors
    );
    expect(goalKick.restart).toMatchObject({
      kind: "goal-kick",
      team: "B",
      takerId: "away-keeper",
      position: { x: 880, y: 270 },
    });

    const leftCorner = applyMatchEvents(
      state,
      [outEvent("left", { x: -4, y: 520 })],
      { ...defenderTouched, lastTouchTeamId: "A" },
      bounds,
      actors
    );
    expect(leftCorner.restart).toMatchObject({
      kind: "corner",
      team: "B",
      position: { x: bounds.minX, y: bounds.maxY },
    });

    const leftGoalKick = applyMatchEvents(
      state,
      [outEvent("left", { x: -4, y: 270 })],
      { ...defenderTouched, lastTouchTeamId: "B" },
      bounds,
      actors
    );
    expect(leftGoalKick.restart).toMatchObject({
      kind: "goal-kick",
      team: "A",
      takerId: "home-keeper",
    });
  });

  it("automatically resumes a non-kickoff restart without advancing its paused clock", () => {
    const state = startMatchRestart(createMatchState("A", bounds));
    const restart = applyMatchEvents(
      state,
      [outEvent("top", { x: 120, y: -4 })],
      { ...createFootballEngineState().ball, lastTouchTeamId: "A" },
      bounds,
      actors
    );

    expect(restart.phase).toBe("restartPending");
    const paused = advanceMatchClock(restart, 5);
    expect(paused.phase).toBe("restartPending");
    expect(paused.elapsedSeconds).toBe(state.elapsedSeconds);

    const resumed = advanceMatchClock(paused, 1);
    expect(resumed.phase).toBe("inPlay");
    expect(resumed.restart).toBeNull();
    expect(resumed.elapsedSeconds).toBe(state.elapsedSeconds);
  });

  it("ends only when requested and then stops the elapsed clock", () => {
    const inPlay = startMatchRestart(createMatchState("A", bounds));
    const ended = finishMatch(advanceMatchClock(inPlay, 90));

    expect(ended.phase).toBe("finished");
    expect(advanceMatchClock(ended, 60).elapsedSeconds).toBe(90);
    expect(finishMatch(ended)).toBe(ended);
  });
});
