import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IDLE_CONTROL_INTENT, type LocalControlIntent } from "../../game/input";
import { LocalControls } from "./LocalControls";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

function enablePointerEvents() {
  vi.stubGlobal("PointerEvent", MouseEvent);
}

describe("local keyboard and touch controls", () => {
  it("emits normalized keyboard movement and gameplay actions", () => {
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
    const diagonalMove = onIntentChange.mock.calls[1]?.[0] as
      | LocalControlIntent
      | undefined;
    expect(diagonalMove?.move.x).toBeCloseTo(Math.SQRT1_2);
    expect(diagonalMove?.move.y).toBeCloseTo(-Math.SQRT1_2);

    fireEvent.keyDown(window, { key: " " });
    const passing = onIntentChange.mock.calls[
      onIntentChange.mock.calls.length - 1
    ]?.[0] as LocalControlIntent | undefined;
    expect(passing?.move.x).toBeCloseTo(Math.SQRT1_2);
    expect(passing?.move.y).toBeCloseTo(-Math.SQRT1_2);
    expect(passing?.action.pass).toBe(true);

    fireEvent.keyUp(window, { key: " " });
    const released = onIntentChange.mock.calls[
      onIntentChange.mock.calls.length - 1
    ]?.[0] as LocalControlIntent | undefined;
    expect(released?.move.x).toBeCloseTo(Math.SQRT1_2);
    expect(released?.move.y).toBeCloseTo(-Math.SQRT1_2);
    expect(released?.action).toEqual(IDLE_CONTROL_INTENT.action);
  });

  it("shows a dedicated throw-in action only for the team taking the restart", () => {
    const onIntentChange = vi.fn();
    render(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
        playerTeam="A"
        restartKind="throw-in"
        restartTeam="A"
      />
    );

    expect(screen.getByRole("button", { name: "Throw In" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Restart" })).toBeNull();
    fireEvent.keyDown(window, { key: "t" });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: IDLE_CONTROL_INTENT.move,
      action: { ...IDLE_CONTROL_INTENT.action, throwIn: true },
    });

    cleanup();
    render(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
        playerTeam="A"
        restartKind="goal-kick"
        restartTeam="B"
      />
    );
    expect(screen.queryByRole("button", { name: "Goal Kick" })).toBeNull();
  });

  it("lets a throw-in taker select a receiver and previews that player's direction", () => {
    const onIntentChange = vi.fn();
    const onRestartReceiverSelect = vi.fn();
    const receivers = [
      { id: "player-3", number: 3, direction: { x: 0.6, y: -0.8 } },
      { id: "player-5", number: 5, direction: { x: -0.8, y: -0.6 } },
    ];
    const props = {
      intent: IDLE_CONTROL_INTENT,
      onIntentChange,
      playerTeam: "A" as const,
      restartKind: "throw-in" as const,
      restartTeam: "A" as const,
      restartReceivers: receivers,
      selectedRestartReceiverId: "player-3",
      onRestartReceiverSelect,
    };
    const view = render(<LocalControls {...props} />);

    const selected = screen.getByRole("button", {
      name: "Throw to teammate #3",
    });
    expect(selected.getAttribute("aria-pressed")).toBe("true");

    fireEvent.click(screen.getByRole("button", {
      name: "Throw to teammate #5",
    }));

    expect(onRestartReceiverSelect).toHaveBeenCalledWith("player-5");
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: { x: -0.8, y: -0.6 },
      action: IDLE_CONTROL_INTENT.action,
    });

    view.rerender(
      <LocalControls
        {...props}
        selectedRestartReceiverId="player-5"
      />
    );
    expect(
      screen.getByRole("button", { name: "Throw to teammate #5" })
        .getAttribute("aria-pressed")
    ).toBe("true");
  });

  it("returns the fixed joystick to centre and permits a simultaneous action", () => {
    enablePointerEvents();
    const onIntentChange = vi.fn();
    render(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
      />
    );

    const joystick = screen.getByRole("button", {
      name: "Move player with the 360-degree joystick",
    });
    vi.spyOn(joystick, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 200,
      bottom: 200,
      width: 200,
      height: 200,
      toJSON: () => ({}),
    });

    fireEvent.pointerDown(joystick, {
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(joystick, {
      pointerId: 1,
      clientX: 168,
      clientY: 100,
    });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: { x: 1, y: 0 },
      action: IDLE_CONTROL_INTENT.action,
    });

    const secondDefender = screen.getByRole("button", { name: "2nd press" });
    fireEvent.pointerDown(secondDefender, { pointerId: 2 });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: { x: 1, y: 0 },
      action: { ...IDLE_CONTROL_INTENT.action, secondDefender: true },
    });

    fireEvent.pointerUp(joystick, { pointerId: 1 });
    expect(onIntentChange).toHaveBeenLastCalledWith({
      move: IDLE_CONTROL_INTENT.move,
      action: { ...IDLE_CONTROL_INTENT.action, secondDefender: true },
    });
    fireEvent.pointerUp(secondDefender, { pointerId: 2 });
    expect(onIntentChange).toHaveBeenLastCalledWith(IDLE_CONTROL_INTENT);
  });

  it("clears movement when a joystick pointer is interrupted or the window blurs", () => {
    enablePointerEvents();
    const onIntentChange = vi.fn();
    render(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
      />
    );
    const joystick = screen.getByRole("button", {
      name: "Move player with the 360-degree joystick",
    });
    vi.spyOn(joystick, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 200,
      bottom: 200,
      width: 200,
      height: 200,
      toJSON: () => ({}),
    });

    fireEvent.pointerDown(joystick, {
      pointerId: 7,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(joystick, {
      pointerId: 7,
      clientX: 160,
      clientY: 100,
    });
    expect(onIntentChange.mock.calls.at(-1)?.[0].move.x).toBeGreaterThan(0);

    fireEvent.pointerCancel(joystick, { pointerId: 7 });
    expect(onIntentChange).toHaveBeenLastCalledWith(IDLE_CONTROL_INTENT);

    fireEvent.pointerDown(joystick, {
      pointerId: 8,
      clientX: 100,
      clientY: 100,
    });
    fireEvent.pointerMove(joystick, {
      pointerId: 8,
      clientX: 160,
      clientY: 100,
    });
    fireEvent.blur(window);
    expect(onIntentChange).toHaveBeenLastCalledWith(IDLE_CONTROL_INTENT);
  });

  it("charges a shot and only recognizes a deliberate hold-and-swipe as power shot", () => {
    enablePointerEvents();
    const onIntentChange = vi.fn();
    render(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
        possessionTeamId="A"
      />
    );
    vi.useFakeTimers();
    vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());

    const shoot = screen.getByRole("button", {
      name: "Hold to charge a shot; hold and swipe for a power shot",
    });
    fireEvent.pointerDown(shoot, {
      pointerId: 3,
      clientX: 100,
      clientY: 100,
    });
    act(() => {
      vi.advanceTimersByTime(700);
    });
    fireEvent.pointerMove(shoot, {
      pointerId: 3,
      clientX: 160,
      clientY: 100,
    });
    fireEvent.pointerUp(shoot, {
      pointerId: 3,
      clientX: 160,
      clientY: 100,
    });

    const shotIntent = onIntentChange.mock.calls[
      onIntentChange.mock.calls.length - 1
    ]?.[0] as LocalControlIntent | undefined;
    expect(shotIntent?.action.shoot).toBe(true);
    expect(shotIntent?.action.powerShot).toBe(true);
    expect(shotIntent?.action.shotPower).toBeCloseTo(0.58, 1);
  });

  it("does not shoot when a charged gesture is cancelled", () => {
    enablePointerEvents();
    const onIntentChange = vi.fn();
    render(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
        possessionTeamId="A"
      />
    );
    vi.stubGlobal("requestAnimationFrame", vi.fn(() => 1));
    vi.stubGlobal("cancelAnimationFrame", vi.fn());

    const shoot = screen.getByRole("button", {
      name: "Hold to charge a shot; hold and swipe for a power shot",
    });
    fireEvent.pointerDown(shoot, { pointerId: 4, clientX: 100, clientY: 100 });
    fireEvent.pointerCancel(shoot, { pointerId: 4 });

    expect(onIntentChange).not.toHaveBeenCalledWith(
      expect.objectContaining({
        action: expect.objectContaining({ shoot: true }),
      })
    );
  });

  it("switches action layouts with possession and cancels held input", () => {
    const onIntentChange = vi.fn();
    const view = render(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
        possessionTeamId="A"
      />
    );
    expect(
      screen.getByRole("button", {
        name: "Hold to charge a shot; hold and swipe for a power shot",
      })
    ).toBeTruthy();

    const pass = screen.getByRole("button", { name: "Pass" });
    fireEvent.pointerDown(pass, { pointerId: 5 });
    expect(
      onIntentChange.mock.calls[onIntentChange.mock.calls.length - 1]?.[0].action
        .pass
    ).toBe(true);

    view.rerender(
      <LocalControls
        intent={IDLE_CONTROL_INTENT}
        onIntentChange={onIntentChange}
        possessionTeamId="B"
      />
    );
    expect(screen.getByRole("button", { name: "Tackle" })).toBeTruthy();
    expect(
      screen.queryByRole("button", {
        name: "Hold to charge a shot; hold and swipe for a power shot",
      })
    ).toBeNull();
    expect(
      onIntentChange.mock.calls[onIntentChange.mock.calls.length - 1]?.[0].action
        .pass
    ).toBe(false);
  });
});
