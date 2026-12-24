import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import { analogMoveIntent, IDLE_CONTROL_INTENT } from "../../game/input";
import type { LocalMoveIntent } from "../../game/input";

interface VirtualJoystickProps {
  sensitivity: number;
  cancelToken: number;
  onMove: (move: LocalMoveIntent) => void;
}

interface KnobPosition {
  readonly x: number;
  readonly y: number;
}

export function VirtualJoystick({
  sensitivity,
  cancelToken,
  onMove,
}: VirtualJoystickProps) {
  const activePointerId = useRef<number | null>(null);
  const previousCancelToken = useRef(cancelToken);
  const joystickRef = useRef<HTMLButtonElement>(null);
  const [knobPosition, setKnobPosition] = useState<KnobPosition>({
    x: 0,
    y: 0,
  });

  const updatePosition = (
    clientX: number,
    clientY: number,
    pointerId: number
  ) => {
    if (activePointerId.current !== pointerId) return;
    const joystick = joystickRef.current;
    if (!joystick) return;
    const bounds = joystick.getBoundingClientRect();
    const usableRadius = Math.min(bounds.width, bounds.height) * 0.34;
    if (usableRadius <= 0) return;

    let x = clientX - (bounds.left + bounds.width / 2);
    let y = clientY - (bounds.top + bounds.height / 2);
    const distance = Math.hypot(x, y);
    if (distance > usableRadius) {
      const scale = usableRadius / distance;
      x *= scale;
      y *= scale;
    }

    setKnobPosition({ x, y });
    onMove(
      analogMoveIntent(
        x / usableRadius,
        y / usableRadius,
        0.14,
        sensitivity
      )
    );
  };

  const release = useCallback((pointerId: number) => {
    if (activePointerId.current !== pointerId) return;
    activePointerId.current = null;
    setKnobPosition({ x: 0, y: 0 });
    onMove(IDLE_CONTROL_INTENT.move);
  }, [onMove]);

  useEffect(() => {
    const handlePointerMove = (event: globalThis.PointerEvent) => {
      if (activePointerId.current !== event.pointerId) return;
      event.preventDefault();
      updatePosition(event.clientX, event.clientY, event.pointerId);
    };
    const handlePointerEnd = (event: globalThis.PointerEvent) => {
      release(event.pointerId);
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: false,
    });
    window.addEventListener("pointerup", handlePointerEnd);
    window.addEventListener("pointercancel", handlePointerEnd);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerEnd);
      window.removeEventListener("pointercancel", handlePointerEnd);
    };
  }, [release]);

  useEffect(() => {
    if (previousCancelToken.current === cancelToken) return;
    previousCancelToken.current = cancelToken;
    activePointerId.current = null;
    setKnobPosition({ x: 0, y: 0 });
    onMove(IDLE_CONTROL_INTENT.move);
  }, [cancelToken, onMove]);

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (activePointerId.current !== null) return;
    event.preventDefault();
    const pointerId = event.pointerId ?? 1;
    activePointerId.current = pointerId;
    if (event.currentTarget.setPointerCapture) {
      event.currentTarget.setPointerCapture(pointerId);
    }
    updatePosition(event.clientX, event.clientY, pointerId);
  };

  return (
    <button
      ref={joystickRef}
      type="button"
      className="ngwu-virtual-joystick"
      aria-label="Move player with the 360-degree joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={(event) => {
        event.preventDefault();
        updatePosition(event.clientX, event.clientY, event.pointerId ?? 1);
      }}
      onPointerUp={(event) => release(event.pointerId ?? 1)}
      onPointerCancel={(event) => release(event.pointerId ?? 1)}
      onLostPointerCapture={(event) => release(event.pointerId ?? 1)}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span className="ngwu-virtual-joystick-guide" aria-hidden="true" />
      <span
        className="ngwu-virtual-joystick-knob"
        aria-hidden="true"
        style={{
          transform: `translate(calc(-50% + ${knobPosition.x}px), calc(-50% + ${knobPosition.y}px))`,
        }}
      />
    </button>
  );
}
