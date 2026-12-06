import { describe, expect, it } from "vitest";
import { getPlayerAnimationState, stepPlayerEntity } from "./playerEntity";

describe("player entity movement", () => {
  const bounds = { minX: 0, maxX: 960, minY: 0, maxY: 540 };

  it("moves on one fixed timestep and remains inside pitch bounds", () => {
    const player = stepPlayerEntity(
      { x: 480, y: 270, radius: 18 },
      { x: 1, y: 0 },
      1,
      bounds
    );
    expect(player).toEqual({ x: 650, y: 270, radius: 18 });
  });

  it("normalizes diagonal movement", () => {
    const player = stepPlayerEntity(
      { x: 480, y: 270, radius: 18 },
      { x: 1, y: 1 },
      1,
      bounds
    );
    expect(player.x).toBeCloseTo(600.208, 3);
    expect(player.y).toBeCloseTo(390.208, 3);
  });

  it("preserves partial analog-stick magnitude", () => {
    const player = stepPlayerEntity(
      { x: 480, y: 270, radius: 18 },
      { x: 0.5, y: 0 },
      1,
      bounds
    );
    expect(player.x).toBe(565);
    expect(player.y).toBe(270);
  });

  it("clamps at the pitch boundary", () => {
    const player = stepPlayerEntity(
      { x: 950, y: 520, radius: 18 },
      { x: 1, y: 1 },
      1,
      bounds
    );
    expect(player.x).toBe(942);
    expect(player.y).toBe(522);
  });

  it("resolves overlap against another player entity", () => {
    const player = stepPlayerEntity(
      { x: 100, y: 100, radius: 18 },
      { x: 1, y: 0 },
      0.1,
      bounds,
      170,
      [{ x: 125, y: 100, radius: 18 }]
    );

    expect(player.x).toBe(89);
    expect(player.y).toBe(100);
  });

  it("switches between idle and running animation states from movement input", () => {
    expect(getPlayerAnimationState({ x: 0, y: 0 })).toBe("idle");
    expect(getPlayerAnimationState({ x: 1, y: 0 })).toBe("running");
  });
});
