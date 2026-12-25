import { describe, expect, it } from "vitest";
import { FIELD_BOUNDS, PROTOTYPE_GOALS } from "./pitchGeometry";
import { PITCH_VIEWPORT } from "./pitchViewport";

describe("shared pitch geometry", () => {
  it("expands the playable field while staying inside the Phaser viewport", () => {
    expect(FIELD_BOUNDS).toEqual({
      minX: 8,
      maxX: 952,
      minY: 8,
      maxY: 532,
    });
    expect(FIELD_BOUNDS.maxX - FIELD_BOUNDS.minX).toBeGreaterThan(904);
    expect(FIELD_BOUNDS.maxY - FIELD_BOUNDS.minY).toBeGreaterThan(484);
    expect(FIELD_BOUNDS.maxX).toBeLessThan(PITCH_VIEWPORT.width);
    expect(FIELD_BOUNDS.maxY).toBeLessThan(PITCH_VIEWPORT.height);
    expect(PROTOTYPE_GOALS.map(({ side }) => side)).toEqual(["left", "right"]);
    expect(PROTOTYPE_GOALS.every(({ minY, maxY }) =>
      minY > FIELD_BOUNDS.minY && maxY < FIELD_BOUNDS.maxY
    )).toBe(true);
  });
});
