import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_CONTROL_PREFERENCES,
  readControlPreferences,
  writeControlPreferences,
} from "./controlPreferences";

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("control preferences", () => {
  it("uses defaults and persists supported control settings", () => {
    expect(readControlPreferences()).toEqual(DEFAULT_CONTROL_PREFERENCES);

    const preferences = {
      ...DEFAULT_CONTROL_PREFERENCES,
      layout: "compact" as const,
      buttonOpacity: 0.65,
      joystickSensitivity: 1.2,
      hapticsEnabled: false,
      controlsVisible: false,
    };
    writeControlPreferences(preferences);

    expect(readControlPreferences()).toEqual(preferences);
  });

  it("clamps malformed numeric settings and falls back for invalid values", () => {
    window.localStorage.setItem(
      "ngwu-fc-control-preferences",
      JSON.stringify({
        layout: "unexpected",
        buttonOpacity: 2,
        joystickSensitivity: 0.1,
        hapticsEnabled: true,
        controlsVisible: true,
      })
    );

    expect(readControlPreferences()).toEqual({
      ...DEFAULT_CONTROL_PREFERENCES,
      buttonOpacity: 1,
      joystickSensitivity: 0.5,
    });
  });
});
