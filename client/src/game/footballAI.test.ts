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

    expect(supportDecision?.move).toEqual({ x: 1, y: 1 });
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
});
