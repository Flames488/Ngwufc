import { describe, expect, it } from "vitest";
import {
  createFootballEngineState,
  createPrototypeGoalMouths,
  resetBallForRestart,
  stepFootballEngine,
  type FootballActor,
  type FootballEngineState,
  type GoalMouth,
} from "./footballEngine";
import { IDLE_CONTROL_INTENT, type LocalControlIntent } from "./input";

const bounds = { minX: 0, maxX: 100, minY: 0, maxY: 100 };
const home: FootballActor = {
  id: "home-1",
  teamId: "A",
  x: 30,
  y: 50,
  radius: 8,
  facing: { x: 1, y: 0 },
};
const away: FootballActor = {
  id: "away-1",
  teamId: "B",
  x: 70,
  y: 50,
  radius: 8,
  facing: { x: -1, y: 0 },
};

function intent(
  action: Partial<LocalControlIntent["action"]>
): LocalControlIntent {
  return {
    move: IDLE_CONTROL_INTENT.move,
    action: { ...IDLE_CONTROL_INTENT.action, ...action },
  };
}

function step(
  state: FootballEngineState,
  actors: readonly FootballActor[],
  control: LocalControlIntent = IDLE_CONTROL_INTENT,
  elapsedSeconds = 1 / 60,
  goals: readonly GoalMouth[] = []
) {
  return stepFootballEngine(
    state,
    actors,
    home.id,
    control,
    elapsedSeconds,
    bounds,
    goals
  );
}

describe("football engine", () => {
  it("acquires a nearby loose ball and keeps it at the carrier's feet", () => {
    const state = createFootballEngineState({ x: home.x, y: home.y });
    const acquired = step(state, [home, away]);
    expect(acquired.state.ball.carrierId).toBe(home.id);
    expect(acquired.events).toContainEqual({
      type: "possession-changed",
      playerId: home.id,
      teamId: "A",
      previousPlayerId: null,
    });

    const moved = step(acquired.state, [{ ...home, x: 40 }, away]);
    expect(moved.state.ball.position.x).toBeGreaterThan(
      acquired.state.ball.position.x
    );
    expect(moved.state.ball.carrierId).toBe(home.id);
  });

  it("kicks on a pass edge, advances the ball, and does not repeat while held", () => {
    const state = {
      ...createFootballEngineState({ x: home.x, y: home.y }),
      ball: {
        ...createFootballEngineState({ x: home.x, y: home.y }).ball,
        carrierId: home.id,
      },
    };
    const passing = step(state, [home, away], intent({ pass: true }));
    expect(passing.events[0]?.type).toBe("pass");
    expect(passing.state.ball.position.x).toBeGreaterThan(home.x);

    const held = step(passing.state, [home, away], intent({ pass: true }));
    expect(held.events.some((event) => event.type === "pass")).toBe(false);
    expect(held.state.ball.position.x).toBeGreaterThan(
      passing.state.ball.position.x
    );
  });

  it("supports directional shots and decelerates a loose ball by friction", () => {
    const state = {
      ...createFootballEngineState({ x: home.x, y: home.y }),
      ball: {
        ...createFootballEngineState({ x: home.x, y: home.y }).ball,
        carrierId: home.id,
      },
    };
    const shot = step(
      state,
      [home, away],
      intent({ shoot: true }),
      1 / 60
    );
    expect(shot.events[0]?.type).toBe("shot");
    expect(shot.events[0]).toMatchObject({
      type: "shot",
      direction: { x: 1, y: 0 },
    });

    const movingBall = {
      ...createFootballEngineState({ x: 50, y: 50 }),
      ball: {
        ...createFootballEngineState({ x: 50, y: 50 }).ball,
        velocity: { x: 120, y: 0 },
      },
    };
    const slowed = step(
      movingBall,
      [],
      IDLE_CONTROL_INTENT,
      0.1
    );
    expect(Math.hypot(slowed.state.ball.velocity.x, slowed.state.ball.velocity.y))
      .toBeLessThan(120);
  });

  it("receives a moving pass and reports an opposing-team interception", () => {
    const state = createFootballEngineState({ x: 48, y: 50 });
    const approaching = {
      ...state,
      ball: {
        ...state.ball,
        position: { x: 60, y: 50 },
        velocity: { x: 120, y: 0 },
        lastTouchTeamId: "A",
      },
    };
    const result = step(approaching, [home, away], IDLE_CONTROL_INTENT, 0.05);
    expect(result.state.ball.carrierId).toBe(away.id);
    expect(result.events).toContainEqual({
      type: "interception",
      playerId: away.id,
      teamId: "B",
      previousTeamId: "A",
    });
  });

  it("tackles an opposing carrier and releases the ball", () => {
    const state = createFootballEngineState({ x: away.x, y: away.y });
    const carrying = {
      ...state,
      ball: { ...state.ball, carrierId: away.id },
    };
    const nearbyHome = { ...home, x: 34 };
    const result = step(
      carrying,
      [nearbyHome, away],
      intent({ tackle: true })
    );
    expect(result.state.ball.carrierId).toBeNull();
    expect(result.events).toContainEqual({
      type: "tackle",
      playerId: home.id,
      teamId: "A",
      targetId: away.id,
    });
  });

  it("processes an AI tackle once while its action remains held", () => {
    const state = createFootballEngineState({ x: home.x, y: home.y });
    const carrying = {
      ...state,
      ball: { ...state.ball, carrierId: home.id },
    };
    const nearbyAway = { ...away, x: 34 };
    const aiTackle = {
      actorId: nearbyAway.id,
      intent: intent({ tackle: true }),
    };
    const first = stepFootballEngine(
      carrying,
      [home, nearbyAway],
      home.id,
      IDLE_CONTROL_INTENT,
      1 / 60,
      bounds,
      [],
      [aiTackle]
    );
    expect(first.events.some((event) => event.type === "tackle")).toBe(true);

    const held = stepFootballEngine(
      first.state,
      [home, nearbyAway],
      home.id,
      IDLE_CONTROL_INTENT,
      1 / 60,
      bounds,
      [],
      [aiTackle]
    );
    expect(held.events.some((event) => event.type === "tackle")).toBe(false);
  });

  it("detects provisional goal-mouth crossings and other boundary exits", () => {
    const goalState = createFootballEngineState({ x: 95, y: 50 });
    const approachingGoal = {
      ...goalState,
      ball: {
        ...goalState.ball,
        velocity: { x: 300, y: 0 },
        lastTouchTeamId: "A",
      },
    };
    const goal = step(
      approachingGoal,
      [],
      IDLE_CONTROL_INTENT,
      0.05,
      createPrototypeGoalMouths(bounds, 0.5)
    );
    expect(goal.state.ball.status).toBe("goal");
    expect(goal.events[0]?.type).toBe("goal-detected");

    const outside = step(
      {
        ...approachingGoal,
        ball: { ...approachingGoal.ball, position: { x: 95, y: 5 } },
      },
      [],
      IDLE_CONTROL_INTENT,
      0.05,
      createPrototypeGoalMouths(bounds, 0.5)
    );
    expect(outside.state.ball.status).toBe("out");
    expect(outside.events[0]?.type).toBe("ball-out");
  });

  it("does not score or restart automatically and allows an explicit reset", () => {
    const state = createFootballEngineState({ x: home.x, y: home.y });
    const outState = {
      ...state,
      ball: { ...state.ball, status: "out" as const, carrierId: null },
    };
    const unchanged = step(outState, [home, away]);
    expect(unchanged.state.ball.status).toBe("out");
    const restarted = resetBallForRestart(unchanged.state, { x: 50, y: 50 });
    expect(restarted.ball.status).toBe("inPlay");
    expect(restarted.ball.position).toEqual({ x: 50, y: 50 });
    expect(restarted.ball.carrierId).toBeNull();
  });
});
