import { render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OnlineRoomSnapshot } from "@ngwu/game-core";
import { ThreePlayerOverlay } from "./ThreePlayerOverlay.js";

vi.mock("three", () => ({
  WebGLRenderer: class {
    constructor() {
      throw new Error("WebGL is unavailable.");
    }
  },
}));

const userAgentDescriptor = Object.getOwnPropertyDescriptor(
  window.navigator,
  "userAgent"
);

afterEach(() => {
  vi.restoreAllMocks();
  if (userAgentDescriptor) {
    Object.defineProperty(window.navigator, "userAgent", userAgentDescriptor);
  }
});

describe("Three.js player overlay fallback", () => {
  it("reports WebGL initialization failure so Phaser player sprites stay visible", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    Object.defineProperty(window.navigator, "userAgent", {
      configurable: true,
      value: "Mozilla/5.0",
    });
    const onAvailabilityChange = vi.fn();
    const snapshot: OnlineRoomSnapshot = {
      code: "ABC234",
      status: "waiting",
      serverTime: 0,
      seats: [{ team: "A", connected: true }],
      game: null,
    };

    render(
      <ThreePlayerOverlay
        snapshot={snapshot}
        teamSide="A"
        onAvailabilityChange={onAvailabilityChange}
      />
    );

    await waitFor(() => {
      expect(onAvailabilityChange).toHaveBeenLastCalledWith(false);
    });
  });
});
