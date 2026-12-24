import { describe, expect, it } from "vitest";
import {
  analogMoveIntent,
  actionIntentFromKey,
  moveIntentFromKey,
  normalizeMoveIntent,
} from "./input";

describe("local control intents", () => {
  it("maps movement keys to normalized directions", () => {
    expect(moveIntentFromKey("w")).toEqual({ x: 0, y: -1 });
    expect(moveIntentFromKey("ArrowRight")).toEqual({ x: 1, y: 0 });
    expect(moveIntentFromKey("Enter")).toBeNull();
    expect(actionIntentFromKey(" ")).toBe("pass");
    expect(actionIntentFromKey("g")).toBe("through");
    expect(actionIntentFromKey("f")).toBe("shoot");
    expect(actionIntentFromKey("e")).toBe("tackle");
    expect(actionIntentFromKey("x")).toBe("slide");
    expect(actionIntentFromKey("q")).toBe("switch");
    expect(actionIntentFromKey("Shift")).toBe("sprint");
    expect(actionIntentFromKey("c")).toBe("secondDefender");
    expect(actionIntentFromKey("r")).toBe("clear");
    expect(actionIntentFromKey("t")).toBe("throwIn");
    expect(actionIntentFromKey("Tab")).toBeNull();
  });

  it("normalizes analogue vectors without making diagonal movement faster", () => {
    const diagonal = normalizeMoveIntent(1, 1);
    expect(Math.hypot(diagonal.x, diagonal.y)).toBeCloseTo(1);
    expect(normalizeMoveIntent(-20, 10)).toEqual({
      x: -2 / Math.sqrt(5),
      y: 1 / Math.sqrt(5),
    });
    expect(normalizeMoveIntent(0, 0)).toEqual({ x: 0, y: 0 });
    expect(normalizeMoveIntent(Number.NaN, 1)).toEqual({ x: 0, y: 0 });
  });

  it("filters joystick drift and preserves analog magnitude and sensitivity", () => {
    expect(analogMoveIntent(0.05, 0.05)).toEqual({ x: 0, y: 0 });
    const fullStick = analogMoveIntent(0.6, 0.8);
    expect(fullStick.x).toBeCloseTo(0.6);
    expect(fullStick.y).toBeCloseTo(0.8);

    const reducedSensitivity = analogMoveIntent(0, 0.64, 0.2, 0.5);
    expect(reducedSensitivity.x).toBe(0);
    expect(reducedSensitivity.y).toBeCloseTo(0.275);
  });
});
