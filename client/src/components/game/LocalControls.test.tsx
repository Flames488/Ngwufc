import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { IDLE_CONTROL_INTENT, type LocalControlIntent } from "../../game/input";
import { LocalControls } from "./LocalControls";

afterEach(cleanup);

describe("local keyboard and touch controls", () => {
  it("emits directional movement and keyboard actions", () => {
    const onIntentChange = vi.fn();
    render(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
      />
    );

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: { x: 1, y: 0 },
      action: IDLE_CONTROL_INTENT.action,
    });

    fireEvent.keyDown(window, { key: "ArrowUp" });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: { x: 1, y: -1 },
      action: IDLE_CONTROL_INTENT.action,
    });

    fireEvent.keyUp(window, { key: "ArrowRight" });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: { x: 0, y: -1 },
      action: IDLE_CONTROL_INTENT.action,
    });

    fireEvent.keyDown(window, { key: " " });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: { x: 0, y: -1 },
      action: { ...IDLE_CONTROL_INTENT.action, pass: true },
    });

    fireEvent.keyUp(window, { key: " " });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: { x: 0, y: -1 },
      action: IDLE_CONTROL_INTENT.action,
    });
  });

  it("emits and releases touch movement and action-button intents", () => {
    const onIntentChange = vi.fn();
    render(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
      />
    );

    const moveUp = screen.getByRole("button", { name: "Move up" });
    fireEvent.pointerDown(moveUp, { pointerId: 1 });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: { x: 0, y: -1 },
      action: IDLE_CONTROL_INTENT.action,
    });

    fireEvent.pointerUp(moveUp, { pointerId: 1 });
    expect(onIntentChange).toHaveBeenLastCalledWith(IDLE_CONTROL_INTENT);

    fireEvent.click(screen.getByRole("button", { name: "Pass" }));
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: IDLE_CONTROL_INTENT.move,
      action: { ...IDLE_CONTROL_INTENT.action, pass: true },
    });
  });

  it("releases button actions after the parent reflects the active intent", () => {
    function ControlledControls() {
      const [intent, setIntent] =
        useState<LocalControlIntent>(IDLE_CONTROL_INTENT);
      return (
        <>
          <output>{intent.action.pass ? "pass-active" : "idle"}</output>
          <LocalControls intent={intent} onIntentChange={setIntent} />
        </>
      );
    }

    vi.useFakeTimers();
    try {
      render(<ControlledControls />);
      fireEvent.click(screen.getByRole("button", { name: "Pass" }));
      expect(screen.getByText("pass-active")).toBeTruthy();

      act(() => {
        vi.advanceTimersByTime(240);
      });
      expect(screen.getByText("idle")).toBeTruthy();

      fireEvent.click(screen.getByRole("button", { name: "Pass" }));
      expect(screen.getByText("pass-active")).toBeTruthy();
      act(() => {
        vi.advanceTimersByTime(240);
      });
    } finally {
      vi.useRealTimers();
    }
  });
});
