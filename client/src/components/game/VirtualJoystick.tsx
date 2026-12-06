import { useEffect, useRef, useState, type PointerEvent } from "react";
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
  const [knobPosition, setKnobPosition] = useState<KnobPosition>({
    x: 0,
    y: 0,
  });

  const updatePosition = (
    event: PointerEvent<HTMLButtonElement>,
    pointerId: number
  ) => {
    if (activePointerId.current !== pointerId) return;
    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    const usableRadius = Math.min(bounds.width, bounds.height) * 0.34;
    if (usableRadius <= 0) return;

    let x = event.clientX - (bounds.left + bounds.width / 2);
    let y = event.clientY - (bounds.top + bounds.height / 2);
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

  const release = (pointerId: number) => {
    if (activePointerId.current !== pointerId) return;
    activePointerId.current = null;
    setKnobPosition({ x: 0, y: 0 });
    onMove(IDLE_CONTROL_INTENT.move);
  };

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
    updatePosition(event, pointerId);
  };

  return (
    <button
      type="button"
      className="ngwu-virtual-joystick"
      aria-label="Move player with the 360-degree joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={(event) =>
        updatePosition(event, event.pointerId ?? 1)
      }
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
