import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  IDLE_CONTROL_INTENT,
  moveIntentFromKey,
  normalizeMoveIntent,
  type LocalActionIntent,
  type LocalControlIntent,
  type LocalMoveIntent,
} from "../../game/input";

export interface LocalControlsProps {
  intent: LocalControlIntent;
  onIntentChange: (intent: LocalControlIntent) => void;
}

function mergeMove(
  pressedKeys: Set<string>,
  fallback: LocalMoveIntent
): LocalMoveIntent {
  const horizontal =
    (pressedKeys.has("arrowright") || pressedKeys.has("d") ? 1 : 0) -
    (pressedKeys.has("arrowleft") || pressedKeys.has("a") ? 1 : 0);
  const vertical =
    (pressedKeys.has("arrowdown") || pressedKeys.has("s") ? 1 : 0) -
    (pressedKeys.has("arrowup") || pressedKeys.has("w") ? 1 : 0);

  if (horizontal !== 0 || vertical !== 0) {
    return normalizeMoveIntent(horizontal, vertical);
  }
  return fallback;
}

export function LocalControls({ intent, onIntentChange }: LocalControlsProps) {
  const pressedKeysRef = useRef(new Set<string>());
  const actionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [activeMove, setActiveMove] = useState<LocalMoveIntent>(intent.move);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (moveIntentFromKey(key) || key === " " || key === "enter") {
        event.preventDefault();
      }
      pressedKeysRef.current.add(key);
      const move = mergeMove(pressedKeysRef.current, IDLE_CONTROL_INTENT.move);
      setActiveMove(move);
      onIntentChange({
        move,
        action: key === " " ? { pass: true, shoot: false, switch: false } : intent.action,
      });
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      pressedKeysRef.current.delete(key);
      const move = mergeMove(pressedKeysRef.current, IDLE_CONTROL_INTENT.move);
      setActiveMove(move);
      onIntentChange({
        move,
        action: key === " " ? IDLE_CONTROL_INTENT.action : intent.action,
      });
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
    };
  }, [intent.action, onIntentChange]);

  const setTouchMove = (move: LocalMoveIntent) => {
    pressedKeysRef.current.clear();
    setActiveMove(move);
    onIntentChange({ move, action: intent.action });
  };

  const releaseTouchMove = () => setTouchMove(IDLE_CONTROL_INTENT.move);

  const triggerAction = (action: keyof LocalActionIntent) => {
    const nextAction: LocalActionIntent = {
      pass: action === "pass",
      shoot: action === "shoot",
      switch: action === "switch",
    };
    onIntentChange({ move: activeMove, action: nextAction });
    if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
    actionTimerRef.current = setTimeout(() => {
      onIntentChange({ move: activeMove, action: IDLE_CONTROL_INTENT.action });
    }, 240);
  };

  const holdProps = (move: LocalMoveIntent) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      setTouchMove(move);
    },
    onPointerUp: releaseTouchMove,
    onPointerCancel: releaseTouchMove,
  });

  return (
    <div className="ngwu-local-controls" aria-label="Local pitch controls">
      <div className="ngwu-control-dpad" aria-label="Movement controls">
        <button type="button" aria-label="Move up" {...holdProps(normalizeMoveIntent(0, -1))}>
          Up
        </button>
        <button type="button" aria-label="Move left" {...holdProps(normalizeMoveIntent(-1, 0))}>
          Left
        </button>
        <button type="button" aria-label="Stop movement" onClick={releaseTouchMove}>
          Stop
        </button>
        <button type="button" aria-label="Move right" {...holdProps(normalizeMoveIntent(1, 0))}>
          Right
        </button>
        <button type="button" aria-label="Move down" {...holdProps(normalizeMoveIntent(0, 1))}>
          Down
        </button>
      </div>
      <div className="ngwu-control-actions" aria-label="Action controls">
        <button type="button" onClick={() => triggerAction("switch")}>Switch</button>
        <button type="button" onClick={() => triggerAction("pass")}>Pass</button>
        <button type="button" onClick={() => triggerAction("shoot")}>Shoot</button>
      </div>
    </div>
  );
}
