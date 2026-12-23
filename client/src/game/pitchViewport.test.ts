import { describe, expect, it } from "vitest";
import {
  PITCH_VIEWPORT,
  toPitchOverlayPosition,
} from "./pitchViewport.js";

describe("shared Phaser and Three.js pitch viewport", () => {
  it("uses the same 960 by 540 coordinate space and flips screen Y for Three.js", () => {
    expect(PITCH_VIEWPORT).toEqual({ width: 960, height: 540 });
    expect(toPitchOverlayPosition(0, 0)).toEqual({ x: 0, y: 540 });
    expect(toPitchOverlayPosition(480, 270)).toEqual({ x: 480, y: 270 });
    expect(toPitchOverlayPosition(960, 540)).toEqual({ x: 960, y: 0 });
  });
});
