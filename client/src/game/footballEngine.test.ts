import { describe, expect, it } from "vitest";
import {
  createFootballEngineState,
  createPrototypeGoalMouths,
  releaseRestartBall,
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

  it("lofts shots and lets an airborne ball bounce while preserving horizontal momentum", () => {
    const state = {
      ...createFootballEngineState({ x: home.x, y: home.y }),
      ball: {
        ...createFootballEngineState({ x: home.x, y: home.y }).ball,
        carrierId: home.id,
      },
    };
    const shot = step(state, [home, away], intent({ shoot: true }), 0.05);
    expect(shot.state.ball.height).toBeGreaterThan(0);
    expect(shot.state.ball.verticalVelocity).toBeGreaterThan(0);

    let bounceState = {
      ...createFootballEngineState({ x: 50, y: 50 }),
      ball: {
        ...createFootballEngineState({ x: 50, y: 50 }).ball,
        velocity: { x: 60, y: 0 },
        verticalVelocity: 220,
      },
    };
    let bounced = false;
    for (let frame = 0; frame < 20; frame += 1) {
      bounceState = step(bounceState, [], IDLE_CONTROL_INTENT, 0.05).state;
      if (bounceState.ball.height === 0 && bounceState.ball.verticalVelocity > 0) {
        bounced = true;
        break;
      }
    }

    expect(bounced).toBe(true);
    expect(bounceState.ball.position.x).toBeGreaterThan(50);
  });

  it("charges shots and rejects undercharged power-shot gestures", () => {
    const state = {
      ...createFootballEngineState({ x: home.x, y: home.y }),
      ball: {
        ...createFootballEngineState({ x: home.x, y: home.y }).ball,
        carrierId: home.id,
      },
    };
    const rejected = step(
      state,
      [home, away],
      intent({ shoot: true, shotPower: 0.4, powerShot: true })
    );
    expect(rejected.events.some((event) => event.type === "shot")).toBe(false);
    expect(rejected.state.ball.carrierId).toBe(home.id);

    const powered = step(
      state,
      [home, away],
      intent({ shoot: true, shotPower: 0.9, powerShot: true })
    );
    expect(powered.events).toContainEqual(
      expect.objectContaining({
        type: "shot",
        playerId: home.id,
        power: 0.9,
        powerShot: true,
      })
    );
    expect(powered.state.ball.velocity.x).toBeGreaterThan(0);
  });

  it("plays a through-ball only when a forward teammate is available", () => {
    const state = {
      ...createFootballEngineState({ x: home.x, y: home.y }),
      ball: {
        ...createFootballEngineState({ x: home.x, y: home.y }).ball,
        carrierId: home.id,
      },
    };
    const teammate = { ...home, id: "home-2", x: 60 };
    const throughBall = step(
      state,
      [home, teammate, away],
      intent({ through: true })
    );
    expect(throughBall.events).toContainEqual(
      expect.objectContaining({
        type: "through-pass",
        playerId: home.id,
        targetPlayerId: teammate.id,
      })
    );
    expect(throughBall.state.ball.velocity.x).toBeGreaterThan(0);

    const rejected = step(state, [home, away], intent({ through: true }));
    expect(rejected.events.some((event) => event.type === "through-pass")).toBe(
      false
    );
    expect(rejected.state.ball.carrierId).toBe(home.id);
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

  it("slides at a longer range and enforces a per-player cooldown", () => {
    const distantOpponent = { ...away, x: 90 };
    const carrying = {
      ...createFootballEngineState({
        x: distantOpponent.x,
        y: distantOpponent.y,
      }),
      ball: {
        ...createFootballEngineState({
          x: distantOpponent.x,
          y: distantOpponent.y,
        }).ball,
        carrierId: distantOpponent.id,
      },
    };
    const first = step(
      carrying,
      [home, distantOpponent],
      intent({ slide: true })
    );
    expect(first.events).toContainEqual({
      type: "slide-tackle",
      playerId: home.id,
      teamId: "A",
      targetId: distantOpponent.id,
    });
    expect(first.state.ball.carrierId).toBeNull();
    expect(first.state.slideCooldownSecondsByPlayer[home.id]).toBeGreaterThan(0);

    const readyAgain = {
      ...first.state,
      ball: { ...first.state.ball, carrierId: distantOpponent.id },
      previousActions: IDLE_CONTROL_INTENT.action,
    };
    const blocked = step(
      readyAgain,
      [home, distantOpponent],
      intent({ slide: true })
    );
    expect(blocked.events.some((event) => event.type === "slide-tackle")).toBe(
      false
    );
    expect(blocked.state.ball.carrierId).toBe(distantOpponent.id);
  });

  it("clears the ball only from the defensive third and within reach", () => {
    const closeOpponent = { ...away, x: 12 };
    const carrying = {
      ...createFootballEngineState({ x: closeOpponent.x, y: closeOpponent.y }),
      ball: {
        ...createFootballEngineState({ x: closeOpponent.x, y: closeOpponent.y })
          .ball,
        carrierId: closeOpponent.id,
      },
    };
    const cleared = step(
      carrying,
      [home, closeOpponent],
      intent({ clear: true })
    );
    expect(cleared.events).toContainEqual(
      expect.objectContaining({
        type: "clearance",
        playerId: home.id,
        teamId: "A",
        direction: { x: 1, y: 0 },
      })
    );
    expect(cleared.state.ball.carrierId).toBeNull();

    const outOfZone = step(
      carrying,
      [{ ...home, x: 60 }, closeOpponent],
      intent({ clear: true })
    );
    expect(outOfZone.events.some((event) => event.type === "clearance")).toBe(
      false
    );
    expect(outOfZone.state.ball.carrierId).toBe(closeOpponent.id);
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

    const overCrossbar = step(
      {
        ...approachingGoal,
        ball: {
          ...approachingGoal.ball,
          height: 120,
          verticalVelocity: 0,
        },
      },
      [],
      IDLE_CONTROL_INTENT,
      0.05,
      createPrototypeGoalMouths(bounds, 0.5)
    );
    expect(overCrossbar.state.ball.status).toBe("out");
    expect(overCrossbar.events[0]?.type).toBe("ball-out");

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

  it("releases a throw-in with an aerial trajectory and temporarily blocks the thrower", () => {
    const state = createFootballEngineState({ x: 30, y: 0 });
    const released = releaseRestartBall(state, home, "throw-in", { x: 0, y: -1 });

    expect(released.ball).toMatchObject({
      status: "inPlay",
      carrierId: null,
      lastTouchTeamId: "A",
      height: 0,
      pickupBlockedPlayerId: home.id,
    });
    expect(released.ball.velocity.y).toBeLessThan(0);
    expect(released.ball.verticalVelocity).toBeGreaterThan(0);
  });

  it("uses the selected teammate's position to set a reachable throw-in trajectory", () => {
    const state = createFootballEngineState({ x: 30, y: 50 });
    const target = { x: 260, y: 30 };
    const released = releaseRestartBall(
      state,
      home,
      "throw-in",
      { x: target.x - home.x, y: target.y - home.y },
      target
    );

    expect(released.ball.velocity.x).toBeGreaterThan(185);
    expect(released.ball.velocity.y).toBeLessThan(0);
    expect(released.ball.verticalVelocity).toBeGreaterThan(0);
    expect(
      released.ball.velocity.y / released.ball.velocity.x
    ).toBeCloseTo((target.y - home.y) / (target.x - home.x));
  });

  it("releases goal kicks and corners toward the aim without leaving the ball owned", () => {
    const state = createFootballEngineState({ x: 90, y: 50 });
    const goalKick = releaseRestartBall(state, away, "goal-kick", { x: 0, y: 0 });
    const corner = releaseRestartBall(state, home, "corner", { x: 1, y: 0 });

    expect(goalKick.ball.carrierId).toBeNull();
    expect(goalKick.ball.lastTouchTeamId).toBe("B");
    expect(goalKick.ball.velocity.x).toBeLessThan(0);
    expect(corner.ball.carrierId).toBeNull();
    expect(corner.ball.lastTouchTeamId).toBe("A");
    expect(corner.ball.velocity.x).toBeGreaterThan(0);
    expect(corner.ball.verticalVelocity).toBeGreaterThan(0);
  });
});
