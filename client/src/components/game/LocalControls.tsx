import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent,
} from "react";
import {
  actionIntentFromKey,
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
  passLabel?: string;
}

function mergeMove(pressedKeys: Set<string>): LocalMoveIntent {
  const horizontal =
    (pressedKeys.has("arrowright") || pressedKeys.has("d") ? 1 : 0) -
    (pressedKeys.has("arrowleft") || pressedKeys.has("a") ? 1 : 0);
  const vertical =
    (pressedKeys.has("arrowdown") || pressedKeys.has("s") ? 1 : 0) -
    (pressedKeys.has("arrowup") || pressedKeys.has("w") ? 1 : 0);
  return normalizeMoveIntent(horizontal, vertical);
}

export function LocalControls({
  intent,
  onIntentChange,
  passLabel = "Pass",
}: LocalControlsProps) {
  const pressedKeysRef = useRef(new Set<string>());
  const activeMoveRef = useRef(intent.move);
  const intentRef = useRef(intent);
  const actionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  intentRef.current = intent;

  const triggerAction = useCallback(
    (action: keyof LocalActionIntent) => {
      onIntentChange({
        move: activeMoveRef.current,
        action: {
          pass: action === "pass",
          shoot: action === "shoot",
          tackle: action === "tackle",
          switch: action === "switch",
        },
      });
      if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
      actionTimerRef.current = setTimeout(() => {
        onIntentChange({
          move: activeMoveRef.current,
          action: IDLE_CONTROL_INTENT.action,
        });
        actionTimerRef.current = null;
      }, 240);
    },
    [onIntentChange]
  );

  useEffect(() => {
    const emit = () => {
      activeMoveRef.current = mergeMove(pressedKeysRef.current);
      onIntentChange({
        move: activeMoveRef.current,
        action: intentRef.current.action,
      });
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const moveKey = moveIntentFromKey(key);
      if (moveKey) {
        event.preventDefault();
        pressedKeysRef.current.add(key);
        emit();
        return;
      }

      const action = actionIntentFromKey(key);
      if (!action) return;
      event.preventDefault();
      if (!event.repeat) triggerAction(action);
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (moveIntentFromKey(key)) {
        pressedKeysRef.current.delete(key);
        emit();
        return;
      }

      if (!actionIntentFromKey(key) || !actionTimerRef.current) return;
      clearTimeout(actionTimerRef.current);
      actionTimerRef.current = null;
      onIntentChange({
        move: activeMoveRef.current,
        action: IDLE_CONTROL_INTENT.action,
      });
    };

    const clearInput = () => {
      pressedKeysRef.current.clear();
      activeMoveRef.current = IDLE_CONTROL_INTENT.move;
      if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
      actionTimerRef.current = null;
      onIntentChange(IDLE_CONTROL_INTENT);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", clearInput);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", clearInput);
      if (actionTimerRef.current) clearTimeout(actionTimerRef.current);
    };
  }, [onIntentChange, triggerAction]);

  const setTouchMove = (move: LocalMoveIntent) => {
    pressedKeysRef.current.clear();
    activeMoveRef.current = move;
    onIntentChange({ move, action: intent.action });
  };

  const releaseTouchMove = () => setTouchMove(IDLE_CONTROL_INTENT.move);

  const holdProps = (move: LocalMoveIntent) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (event.currentTarget.setPointerCapture) {
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      setTouchMove(move);
    },
    onPointerUp: releaseTouchMove,
    onPointerCancel: releaseTouchMove,
  });

  return (
    <div className="ngwu-local-controls" role="group" aria-label="Local pitch controls">
      <div className="ngwu-control-dpad" role="group" aria-label="Movement controls">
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
      <div className="ngwu-control-actions" role="group" aria-label="Action controls">
        <button type="button" onClick={() => triggerAction("switch")}>Switch</button>
        <button type="button" onClick={() => triggerAction("pass")}>{passLabel}</button>
        <button type="button" onClick={() => triggerAction("shoot")}>Shoot</button>
        <button type="button" onClick={() => triggerAction("tackle")}>Tackle</button>
      </div>
      <p className="ngwu-control-hint">
        Move with WASD or arrow keys, {passLabel === "Pass" ? "pass" : "restart"} with
        Space/P, shoot with F, tackle with E, and switch with Q.
      </p>
    </div>
  );
}
