import { describe, expect, it } from "vitest";
import {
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
    expect(actionIntentFromKey("f")).toBe("shoot");
    expect(actionIntentFromKey("e")).toBe("tackle");
    expect(actionIntentFromKey("q")).toBe("switch");
    expect(actionIntentFromKey("Tab")).toBeNull();
  });

  it("normalizes diagonals and clamps unsupported values", () => {
    expect(normalizeMoveIntent(1, 1)).toEqual({ x: 1, y: 1 });
    expect(normalizeMoveIntent(-20, 10)).toEqual({ x: -1, y: 1 });
    expect(normalizeMoveIntent(0, 0)).toEqual({ x: 0, y: 0 });
  });
});
