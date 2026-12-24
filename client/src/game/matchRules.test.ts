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
  { id: "home-1", teamId: "A", x: 200, y: 200, radius: 28, facing: { x: 1, y: 0 } },
  { id: "away-1", teamId: "B", x: 700, y: 300, radius: 28, facing: { x: -1, y: 0 } },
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

  it("awards a kick-in to the team that did not touch the ball last", () => {
    const state = startMatchRestart(createMatchState("A", bounds));
    const ball = { ...createFootballEngineState().ball, lastTouchTeamId: "A" };
    const result = applyMatchEvents(
      state,
      [outEvent("top", { x: 120, y: -4 })],
      ball,
      bounds,
      actors
    );

    expect(result.restart).toEqual({
      kind: "kick-in",
      team: "B",
      position: { x: 120, y: ball.radius },
    });
  });

  it("awards corners and goal kicks from the defending team's last touch", () => {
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
    expect(corner.restart).toEqual({
      kind: "corner",
      team: "A",
      position: { x: 960 - defenderTouched.radius, y: defenderTouched.radius },
    });

    const attackerTouched = { ...defenderTouched, lastTouchTeamId: "A" };
    const goalKick = applyMatchEvents(
      state,
      [outEvent("right", { x: 964, y: 40 })],
      attackerTouched,
      bounds,
      actors
    );
    expect(goalKick.restart).toEqual({
      kind: "goal-kick",
      team: "B",
      position: { x: 880, y: 270 },
    });
  });

  it("ends only when requested and then stops the elapsed clock", () => {
    const inPlay = startMatchRestart(createMatchState("A", bounds));
    const ended = finishMatch(advanceMatchClock(inPlay, 90));

    expect(ended.phase).toBe("finished");
    expect(advanceMatchClock(ended, 60).elapsedSeconds).toBe(90);
    expect(finishMatch(ended)).toBe(ended);
  });
});
