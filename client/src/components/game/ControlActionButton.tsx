import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { GameplayAction } from "../../game/input";

interface ControlActionButtonProps {
  action: GameplayAction;
  label: string;
  primary?: boolean;
  pressed?: boolean;
  cancelToken: number;
  onPress: (action: GameplayAction, pointerId: number) => void;
  onRelease: (action: GameplayAction, pointerId: number) => void;
  onShot: (power: number, powerShot: boolean) => void;
}

interface ShotGesture {
  readonly pointerId: number;
  readonly startedAt: number;
  readonly startX: number;
  readonly startY: number;
  distance: number;
}

export function ControlActionButton({
  action,
  label,
  primary = false,
  pressed = false,
  cancelToken,
  onPress,
  onRelease,
  onShot,
}: ControlActionButtonProps) {
  const activePointerId = useRef<number | null>(null);
  const previousCancelToken = useRef(cancelToken);
  const shotGesture = useRef<ShotGesture | null>(null);
  const animationFrame = useRef<number | null>(null);
  const [charge, setCharge] = useState(0);

  useEffect(
    () => () => {
      if (
        animationFrame.current !== null &&
        typeof cancelAnimationFrame === "function"
      ) {
        cancelAnimationFrame(animationFrame.current);
      }
    },
    []
  );

  useEffect(() => {
    if (previousCancelToken.current === cancelToken) return;
    previousCancelToken.current = cancelToken;
    activePointerId.current = null;
    shotGesture.current = null;
    if (
      animationFrame.current !== null &&
      typeof cancelAnimationFrame === "function"
    ) {
      cancelAnimationFrame(animationFrame.current);
      animationFrame.current = null;
    }
    setCharge(0);
  }, [cancelToken]);

  const animateCharge = () => {
    const gesture = shotGesture.current;
    if (!gesture) return;
    setCharge(Math.min(1, (performance.now() - gesture.startedAt) / 1_200));
    if (typeof requestAnimationFrame === "function") {
      animationFrame.current = requestAnimationFrame(animateCharge);
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (activePointerId.current !== null) return;
    event.preventDefault();
    const pointerId = event.pointerId ?? 1;
    activePointerId.current = pointerId;
    if (event.currentTarget.setPointerCapture) {
      event.currentTarget.setPointerCapture(pointerId);
    }

    if (action === "shoot") {
      shotGesture.current = {
        pointerId,
        startedAt: performance.now(),
        startX: event.clientX,
        startY: event.clientY,
        distance: 0,
      };
      animationFrame.current = requestAnimationFrame(animateCharge);
    } else {
      onPress(action, pointerId);
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const gesture = shotGesture.current;
    if (!gesture || gesture.pointerId !== (event.pointerId ?? 1)) return;
    event.preventDefault();
    gesture.distance = Math.hypot(
      event.clientX - gesture.startX,
      event.clientY - gesture.startY
    );
  };

  const finishPointer = (
    event: PointerEvent<HTMLButtonElement>,
    cancelled: boolean
  ) => {
    const pointerId = event.pointerId ?? 1;
    if (activePointerId.current !== pointerId) return;
    activePointerId.current = null;

    if (action === "shoot") {
      const gesture = shotGesture.current;
      shotGesture.current = null;
      if (
        animationFrame.current !== null &&
        typeof cancelAnimationFrame === "function"
      ) {
        cancelAnimationFrame(animationFrame.current);
        animationFrame.current = null;
      }
      if (!cancelled && gesture) {
        const heldSeconds = (performance.now() - gesture.startedAt) / 1_000;
        const power = Math.max(0.35, Math.min(1, heldSeconds / 1.2));
        const powerShot = heldSeconds >= 0.65 && gesture.distance >= 52;
        onShot(power, powerShot);
      }
      setCharge(0);
      return;
    }

    onRelease(action, pointerId);
  };

  return (
    <button
      type="button"
      className={`ngwu-control-action${primary ? " ngwu-control-action--primary" : ""}${pressed || charge > 0 ? " is-active" : ""}`}
      aria-pressed={pressed || charge > 0}
      aria-label={
        action === "shoot"
          ? "Hold to charge a shot; hold and swipe for a power shot"
          : label
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishPointer(event, false)}
      onPointerCancel={(event) => finishPointer(event, true)}
      onLostPointerCapture={(event) => finishPointer(event, true)}
      onContextMenu={(event) => event.preventDefault()}
    >
      {action === "shoot" ? (
        <svg
          className="ngwu-control-power-ring"
          viewBox="0 0 28 28"
          aria-hidden="true"
        >
          <circle
            cx="14"
            cy="14"
            r="12"
            pathLength="100"
            style={{ strokeDashoffset: `${100 * (1 - charge)}` }}
          />
        </svg>
      ) : null}
      <ActionGlyph action={action} />
      <span className="ngwu-control-action-label">{label}</span>
    </button>
  );
}

function ActionGlyph({ action }: { action: GameplayAction }) {
  switch (action) {
    case "pass":
    case "through":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 19 19 4m-8 0h8v8" />
          {action === "through" ? <path d="m3 13 3 3m1-8 3 3" /> : null}
        </svg>
      );
    case "shoot":
    case "clear":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 5v14m0-14h7m-7 14h7M12 12h8m-4-4 4 4-4 4" />
          {action === "shoot" ? <circle cx="9" cy="12" r="2" /> : null}
        </svg>
      );
    case "sprint":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m13 2-9 12h7l-1 8 10-13h-7z" />
        </svg>
      );
    case "tackle":
    case "slide":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 16h13l3 3H4zm2-5 5-6 4 4-5 5" />
          {action === "slide" ? <path d="M2 21h7" /> : null}
        </svg>
      );
    case "switch":
    case "secondDefender":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 7h14m-4-4 4 4-4 4M19 17H5m4-4-4 4 4 4" />
          {action === "secondDefender" ? <circle cx="12" cy="12" r="2" /> : null}
        </svg>
      );
  }
}
