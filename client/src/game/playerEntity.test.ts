import { describe, expect, it } from "vitest";
import {
  getPlayerAnimationState,
  separatePlayerEntities,
  stepPlayerEntity,
} from "./playerEntity";

describe("player entity movement", () => {
  const bounds = { minX: 0, maxX: 960, minY: 0, maxY: 540 };

  it("accelerates smoothly and remains inside pitch bounds", () => {
    const player = stepPlayerEntity(
      { x: 480, y: 270, radius: 18 },
      { x: 1, y: 0 },
      0.1,
      bounds
    );
    expect(player.x).toBeGreaterThan(480);
    expect(player.x).toBeLessThan(497);
    expect(player.velocityX).toBeGreaterThan(0);
    expect(player.velocityY).toBe(0);
  });

  it("normalizes diagonal movement", () => {
    const player = stepPlayerEntity(
      { x: 480, y: 270, radius: 18 },
      { x: 1, y: 1 },
      0.1,
      bounds
    );
    expect(player.x).toBeCloseTo(player.y + 210, 0);
    expect(player.velocityX ?? 0).toBeCloseTo(player.velocityY ?? 0, 8);
  });

  it("preserves partial analog-stick magnitude", () => {
    const player = stepPlayerEntity(
      { x: 480, y: 270, radius: 18 },
      { x: 0.5, y: 0 },
      0.1,
      bounds
    );
    expect(player.x).toBeGreaterThan(480);
    expect(player.x).toBeLessThan(489);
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

    expect(player.x).toBeLessThan(100);
    expect(player.y).toBe(100);
  });

  it("coasts briefly, decelerates at rest, and drains sprint stamina", () => {
    const moving = stepPlayerEntity(
      { x: 480, y: 270, radius: 18 },
      { x: 1, y: 0 },
      0.1,
      bounds
    );
    const coasting = stepPlayerEntity(
      moving,
      { x: 0, y: 0 },
      0.1,
      bounds
    );
    expect(coasting.x).toBeGreaterThan(moving.x);
    expect(coasting.velocityX).toBeLessThan(moving.velocityX ?? 0);

    const sprintingStart = stepPlayerEntity(
      { x: 480, y: 270, radius: 18 },
      { x: 1, y: 0 },
      0.1,
      bounds,
      170,
      [],
      true
    );
    const sprinting = stepPlayerEntity(
      stepPlayerEntity(
        sprintingStart,
        { x: 1, y: 0 },
        0.1,
        bounds,
        170,
        [],
        true
      ),
      { x: 1, y: 0 },
      0.1,
      bounds,
      170,
      [],
      true
    );
    const jogging = stepPlayerEntity(
      stepPlayerEntity(
        stepPlayerEntity(
          { x: 480, y: 270, radius: 18 },
          { x: 1, y: 0 },
          0.1,
          bounds
        ),
        { x: 1, y: 0 },
        0.1,
        bounds
      ),
      { x: 1, y: 0 },
      0.1,
      bounds
    );
    expect(sprinting.stamina).toBeLessThan(1);
    expect(sprinting.velocityX).toBeGreaterThan(jogging.velocityX ?? 0);
  });

  it("separates stationary overlapping players without leaving the field", () => {
    const separated = separatePlayerEntities(
      [
        { id: "one", x: 100, y: 100, radius: 18 },
        { id: "two", x: 100, y: 100, radius: 18 },
      ],
      bounds
    );

    expect(Math.hypot(
      separated[0]!.x - separated[1]!.x,
      separated[0]!.y - separated[1]!.y
    )).toBeGreaterThanOrEqual(36);
  });

  it("switches between idle and running animation states from movement input", () => {
    expect(getPlayerAnimationState({ x: 0, y: 0 })).toBe("idle");
    expect(getPlayerAnimationState({ x: 1, y: 0 })).toBe("running");
  });
});
