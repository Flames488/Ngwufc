import { describe, expect, it } from "vitest";
import {
  createFootballEngineState,
  type FootballActor,
} from "./footballEngine";
import {
  decideFootballAI,
  selectControlledPlayerAfterPossessionChange,
} from "./footballAI";

const bounds = { minX: 0, maxX: 100, minY: 0, maxY: 100 };
const homeCarrier: FootballActor = {
  id: "home-1",
  teamId: "A",
  x: 30,
  y: 50,
  radius: 8,
  facing: { x: 1, y: 0 },
};
const homeSupport: FootballActor = {
  ...homeCarrier,
  id: "home-2",
  x: 25,
  y: 50,
};
const away: FootballActor = {
  ...homeCarrier,
  id: "away-1",
  teamId: "B",
  x: 70,
  y: 50,
  facing: { x: -1, y: 0 },
};

function ballFor(
  carrierId: string | null,
  position = { x: 50, y: 50 }
) {
  const state = createFootballEngineState(position).ball;
  return { ...state, carrierId };
}

describe("football AI", () => {
  it("moves the support teammate into a distinct forward passing lane", () => {
    const ball = ballFor(homeCarrier.id, { x: homeCarrier.x, y: homeCarrier.y });
    const first = decideFootballAI(
      [homeCarrier, homeSupport, away],
      ball,
      "A",
      homeCarrier.id,
      bounds
    );
    const second = decideFootballAI(
      [homeCarrier, homeSupport, away],
      ball,
      "A",
      homeCarrier.id,
      bounds
    );
    const supportDecision = first.find((decision) => decision.actorId === homeSupport.id);

    expect(supportDecision?.move.x).toBeGreaterThan(0);
    expect(supportDecision?.move.y).toBeGreaterThan(0);
    expect(
      Math.hypot(
        supportDecision?.move.x ?? 0,
        supportDecision?.move.y ?? 0
      )
    ).toBeCloseTo(1);
    expect(supportDecision).toEqual(second.find((decision) => decision.actorId === homeSupport.id));
    expect(first.find((decision) => decision.actorId === away.id)?.move.x).toBe(-1);
  });

  it("presses and tackles a nearby opposing carrier, and shoots near goal", () => {
    const closeAway = { ...away, x: 38 };
    const carryingHome = ballFor(homeCarrier.id, {
      x: homeCarrier.x,
      y: homeCarrier.y,
    });
    const pressure = decideFootballAI(
      [homeCarrier, homeSupport, closeAway],
      carryingHome,
      "A",
      homeCarrier.id,
      bounds
    );
    expect(pressure.find((decision) => decision.actorId === closeAway.id)?.action.tackle)
      .toBe(true);

    const nearGoalAway = { ...away, x: 15 };
    const carryingAway = ballFor(nearGoalAway.id, {
      x: nearGoalAway.x,
      y: nearGoalAway.y,
    });
    const attack = decideFootballAI(
      [homeCarrier, homeSupport, nearGoalAway],
      carryingAway,
      "A",
      homeCarrier.id,
      bounds
    );
    expect(attack.find((decision) => decision.actorId === nearGoalAway.id)?.action.shoot)
      .toBe(true);
  });

  it("sends a second teammate to press only when assistance is requested", () => {
    const thirdDefender = { ...homeCarrier, id: "home-3", x: 48 };
    const carryingAway = ballFor(away.id, { x: away.x, y: away.y });
    const actors = [homeCarrier, homeSupport, thirdDefender, away];
    const withoutRequest = decideFootballAI(
      actors,
      carryingAway,
      "A",
      homeCarrier.id,
      bounds
    );
    const withRequest = decideFootballAI(
      actors,
      carryingAway,
      "A",
      homeCarrier.id,
      bounds,
      true
    );
    const supportWithoutRequest = withoutRequest.find(
      ({ actorId }) => actorId === homeSupport.id
    );
    const supportWithRequest = withRequest.find(
      ({ actorId }) => actorId === homeSupport.id
    );

    expect(supportWithoutRequest?.move.x).toBeLessThan(0);
    expect(supportWithRequest?.move.x).toBeGreaterThan(0);
  });

  it("selects the receiver on teammate possession and the nearest defender after a turnover", () => {
    const previousBall = {
      ...ballFor(null),
      carrierId: homeCarrier.id,
    };
    const received = {
      ...previousBall,
      carrierId: homeSupport.id,
    };
    expect(
      selectControlledPlayerAfterPossessionChange(
        homeCarrier.id,
        previousBall,
        received,
        [homeCarrier, homeSupport, away],
        "A"
      )
    ).toBe(homeSupport.id);

    const turnover = {
      ...received,
      carrierId: away.id,
      position: { x: away.x, y: away.y },
    };
    expect(
      selectControlledPlayerAfterPossessionChange(
        homeSupport.id,
        received,
        turnover,
        [homeCarrier, homeSupport, away],
        "A"
      )
    ).toBe(homeCarrier.id);
  });

  it("keeps a manual selection stable until possession changes", () => {
    const ball = ballFor(homeCarrier.id);
    expect(
      selectControlledPlayerAfterPossessionChange(
        homeSupport.id,
        ball,
        ball,
        [homeCarrier, homeSupport, away],
        "A"
      )
    ).toBe(homeSupport.id);
  });

  it("distributes pressure across a 4v4 lineup and keeps goalkeepers near their goal", () => {
    const fullLineup: FootballActor[] = [
    { ...homeCarrier, x: 365, y: 260, radius: 28, role: "outfield" },
    { ...homeSupport, x: 350, y: 370, radius: 28, role: "outfield" },
    { ...homeCarrier, id: "home-3", x: 500, y: 360, radius: 28, role: "outfield" },
    { ...homeCarrier, id: "home-keeper", x: 66, y: 270, radius: 28, role: "goalkeeper" },
    { ...away, id: "away-press", x: 650, y: 260, radius: 28, role: "outfield" },
    { ...away, id: "away-cover", x: 724, y: 90, radius: 28, role: "outfield" },
    { ...away, id: "away-mid", x: 724, y: 450, radius: 28, role: "outfield" },
    { ...away, id: "away-keeper", x: 892, y: 270, radius: 28, role: "goalkeeper" },
    ];
    const carrier = fullLineup.find((actor) => actor.id === homeCarrier.id);
    if (!carrier) throw new Error("Test lineup is missing its ball carrier.");
    const ball = ballFor(carrier.id, { x: carrier.x, y: carrier.y });
    const decisions = decideFootballAI(
    fullLineup,
    ball,
    "A",
    carrier.id,
    { minX: 28, maxX: 932, minY: 28, maxY: 512 }
    );
    const press = decisions.find(({ actorId }) => actorId === "away-press");
    const cover = decisions.find(({ actorId }) => actorId === "away-cover");
    const goalkeeper = decisions.find(({ actorId }) => actorId === "away-keeper");

    expect(decisions).toHaveLength(7);
    expect(press?.move).toEqual({ x: -1, y: 0 });
    expect(cover?.move.y).toBeGreaterThan(0);
    expect(goalkeeper?.move).toEqual({ x: 0, y: 0 });
  });
});
