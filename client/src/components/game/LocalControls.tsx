import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { RestartKind, RestartReceiverOption } from "@ngwu/game-core";
import type { TeamSide } from "../../data/roster";
import {
  actionIntentFromKey,
  IDLE_CONTROL_INTENT,
  moveIntentFromKey,
  normalizeMoveIntent,
  type GameplayAction,
  type LocalActionIntent,
  type LocalControlIntent,
  type LocalMoveIntent,
} from "../../game/input";
import {
  DEFAULT_CONTROL_PREFERENCES,
  readControlPreferences,
  writeControlPreferences,
  type ControlPreferences,
} from "../../game/controlPreferences";
import { ControlActionButton } from "./ControlActionButton";
import { VirtualJoystick } from "./VirtualJoystick";

interface LocalControlsProps {
  intent: LocalControlIntent;
  onIntentChange: (intent: LocalControlIntent) => void;
  passLabel?: string;
  playerTeam?: TeamSide;
  possessionTeamId?: TeamSide | null;
  restartKind?: RestartKind | null;
  restartTeam?: TeamSide | null;
  restartReceivers?: readonly RestartReceiverOption[];
  selectedRestartReceiverId?: string | null;
  onRestartReceiverSelect?: (receiverId: string) => void;
}

interface ActionButtonDefinition {
  readonly action: GameplayAction;
  readonly label: string;
  readonly primary?: boolean;
}

const ATTACK_ACTIONS: readonly ActionButtonDefinition[] = [
  { action: "shoot", label: "Shoot", primary: true },
  { action: "pass", label: "Pass" },
  { action: "through", label: "Through" },
  { action: "sprint", label: "Sprint" },
];

const DEFEND_ACTIONS: readonly ActionButtonDefinition[] = [
  { action: "tackle", label: "Tackle", primary: true },
  { action: "slide", label: "Slide" },
  { action: "switch", label: "Switch" },
  { action: "secondDefender", label: "2nd press" },
  { action: "clear", label: "Clear" },
  { action: "sprint", label: "Sprint" },
];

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
  playerTeam = "A",
  possessionTeamId = null,
  restartKind = null,
  restartTeam = null,
  restartReceivers = [],
  selectedRestartReceiverId = null,
  onRestartReceiverSelect,
}: LocalControlsProps) {
  const pressedKeysRef = useRef(new Set<string>());
  const joystickMoveRef = useRef(IDLE_CONTROL_INTENT.move);
  const joystickActiveRef = useRef(false);
  const keyboardActionsRef = useRef(new Set<GameplayAction>());
  const pointerActionsRef = useRef(
    new Map<GameplayAction, Set<number>>()
  );
  const shotPulseRef = useRef(false);
  const shotPowerRef = useRef(0);
  const powerShotRef = useRef(false);
  const shotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [preferences, setPreferences] = useState(readControlPreferences);
  const [cancelToken, setCancelToken] = useState(0);
  const attacking = possessionTeamId === playerTeam;

  const getMove = useCallback(
    () =>
      joystickActiveRef.current
        ? joystickMoveRef.current
        : mergeMove(pressedKeysRef.current),
    []
  );

  const emitIntent = useCallback(() => {
    const activeActions = new Set(keyboardActionsRef.current);
    for (const [action, pointerIds] of pointerActionsRef.current) {
      if (pointerIds.size > 0) activeActions.add(action);
    }

    const action: { -readonly [Key in keyof LocalActionIntent]: LocalActionIntent[Key] } = {
      ...IDLE_CONTROL_INTENT.action,
      shotPower: shotPowerRef.current,
      powerShot: powerShotRef.current,
    };
    for (const activeAction of activeActions) {
      action[activeAction] = true;
    }
    if (shotPulseRef.current) action.shoot = true;

    onIntentChange({ move: getMove(), action });
  }, [getMove, onIntentChange]);

  const vibrate = useCallback(() => {
    if (preferences.hapticsEnabled) navigator.vibrate?.(10);
  }, [preferences.hapticsEnabled]);

  const handleActionPress = useCallback(
    (action: GameplayAction, pointerId: number) => {
      const pointerIds = pointerActionsRef.current.get(action) ?? new Set();
      pointerIds.add(pointerId);
      pointerActionsRef.current.set(action, pointerIds);
      vibrate();
      emitIntent();
    },
    [emitIntent, vibrate]
  );

  const handleActionRelease = useCallback(
    (action: GameplayAction, pointerId: number) => {
      const pointerIds = pointerActionsRef.current.get(action);
      pointerIds?.delete(pointerId);
      if (pointerIds?.size === 0) pointerActionsRef.current.delete(action);
      emitIntent();
    },
    [emitIntent]
  );

  const handleShot = useCallback(
    (power: number, powerShot: boolean) => {
      shotPowerRef.current = power;
      powerShotRef.current = powerShot;
      shotPulseRef.current = true;
      vibrate();
      emitIntent();
      if (shotTimerRef.current) clearTimeout(shotTimerRef.current);
      shotTimerRef.current = setTimeout(() => {
        shotPulseRef.current = false;
        shotPowerRef.current = 0;
        powerShotRef.current = false;
        emitIntent();
        shotTimerRef.current = null;
      }, 240);
    },
    [emitIntent, vibrate]
  );

  const handleJoystickMove = useCallback(
    (move: LocalMoveIntent) => {
      joystickActiveRef.current =
        move.x !== 0 || move.y !== 0;
      joystickMoveRef.current = move;
      emitIntent();
    },
    [emitIntent]
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (moveIntentFromKey(key)) {
        event.preventDefault();
        pressedKeysRef.current.add(key);
        emitIntent();
        return;
      }

      const action = actionIntentFromKey(key);
      if (!action) return;
      event.preventDefault();
      if (event.repeat || keyboardActionsRef.current.has(action)) return;
      keyboardActionsRef.current.add(action);
      if (action === "shoot") {
        shotPowerRef.current = 0.35;
        powerShotRef.current = false;
      }
      emitIntent();
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (moveIntentFromKey(key)) {
        pressedKeysRef.current.delete(key);
        emitIntent();
        return;
      }

      const action = actionIntentFromKey(key);
      if (!action || !keyboardActionsRef.current.delete(action)) return;
      if (action === "shoot" && !shotPulseRef.current) {
        shotPowerRef.current = 0;
        powerShotRef.current = false;
      }
      emitIntent();
    };

    const clearInput = () => {
      setCancelToken((token) => token + 1);
      pressedKeysRef.current.clear();
      keyboardActionsRef.current.clear();
      pointerActionsRef.current.clear();
      joystickActiveRef.current = false;
      joystickMoveRef.current = IDLE_CONTROL_INTENT.move;
      shotPulseRef.current = false;
      shotPowerRef.current = 0;
      powerShotRef.current = false;
      if (shotTimerRef.current) clearTimeout(shotTimerRef.current);
      shotTimerRef.current = null;
      emitIntent();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", clearInput);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", clearInput);
      if (shotTimerRef.current) clearTimeout(shotTimerRef.current);
      onIntentChange(IDLE_CONTROL_INTENT);
    };
  }, [emitIntent, onIntentChange]);

  const updatePreferences = (patch: Partial<ControlPreferences>) => {
    setPreferences((current) => ({ ...current, ...patch }));
  };

  useEffect(() => {
    writeControlPreferences(preferences);
  }, [preferences]);

  const previousContextRef = useRef(attacking);
  useEffect(() => {
    if (previousContextRef.current === attacking) return;
    previousContextRef.current = attacking;
    keyboardActionsRef.current.clear();
    pointerActionsRef.current.clear();
    setCancelToken((token) => token + 1);
    shotPulseRef.current = false;
    shotPowerRef.current = 0;
    powerShotRef.current = false;
    if (shotTimerRef.current) clearTimeout(shotTimerRef.current);
    shotTimerRef.current = null;
    emitIntent();
  }, [attacking, emitIntent]);

  const restartActions: readonly ActionButtonDefinition[] = [
    {
      action: restartKind === "throw-in" ? "throwIn" : "pass",
      label:
        restartKind === "throw-in"
          ? "Throw In"
          : restartKind === "corner"
            ? "Cross"
            : restartKind === "goal-kick"
              ? "Goal Kick"
              : "Kickoff",
      primary: true,
    },
  ];
  const actions: readonly ActionButtonDefinition[] = restartKind
    ? restartTeam === playerTeam
      ? restartActions
      : []
    : attacking
      ? ATTACK_ACTIONS
      : DEFEND_ACTIONS;
  const controlStyle = {
    "--ngwu-control-opacity": preferences.buttonOpacity,
    "--ngwu-control-scale": preferences.layout === "compact" ? 0.88 : 1,
  } as CSSProperties;

  return (
    <div
      className={`ngwu-local-controls ngwu-control-hud ngwu-control-hud--${attacking ? "attack" : "defend"}`}
      role="group"
      aria-label="Gameplay controls"
      style={controlStyle}
      data-layout={preferences.layout}
    >
      <details className="ngwu-control-settings">
        <summary aria-label="Control settings">⚙</summary>
        <div className="ngwu-control-settings-panel">
          <strong>Control settings</strong>
          <label>
            <span>Button size</span>
            <select
              value={preferences.layout}
              onChange={(event) =>
                updatePreferences({
                  layout: event.target.value === "compact" ? "compact" : "standard",
                })
              }
            >
              <option value="standard">Standard</option>
              <option value="compact">Compact</option>
            </select>
          </label>
          <label>
            <span>Button opacity</span>
            <input
              type="range"
              min="0.35"
              max="1"
              step="0.05"
              value={preferences.buttonOpacity}
              onChange={(event) =>
                updatePreferences({
                  buttonOpacity: Number(event.target.value),
                })
              }
            />
          </label>
          <label>
            <span>Joystick sensitivity</span>
            <input
              type="range"
              min="0.5"
              max="1.5"
              step="0.1"
              value={preferences.joystickSensitivity}
              onChange={(event) =>
                updatePreferences({
                  joystickSensitivity: Number(event.target.value),
                })
              }
            />
          </label>
          <label className="ngwu-control-setting-toggle">
            <span>Haptic feedback</span>
            <input
              type="checkbox"
              checked={preferences.hapticsEnabled}
              onChange={(event) =>
                updatePreferences({ hapticsEnabled: event.target.checked })
              }
            />
          </label>
          <label className="ngwu-control-setting-toggle">
            <span>Show touch controls</span>
            <input
              type="checkbox"
              checked={preferences.controlsVisible}
              onChange={(event) =>
                updatePreferences({ controlsVisible: event.target.checked })
              }
            />
          </label>
          <button
            type="button"
            className="ngwu-control-settings-reset"
            onClick={() => setPreferences({ ...DEFAULT_CONTROL_PREFERENCES })}
          >
            Reset defaults
          </button>
        </div>
      </details>

      {preferences.controlsVisible ? (
        <>
          <VirtualJoystick
            sensitivity={preferences.joystickSensitivity}
            cancelToken={cancelToken}
            onMove={handleJoystickMove}
          />
          <div
            className="ngwu-control-action-cluster"
            key={attacking ? "attack" : "defend"}
            role="group"
            aria-label={
              restartKind
                ? `${restartKind} actions`
                : attacking
                  ? "Attacking actions"
                  : "Defending actions"
            }
          >
            <span className="ngwu-control-context">
              {restartKind ? "RESTART" : attacking ? "ATTACK" : "DEFEND"}
            </span>
            {actions.map(({ action, label, primary }) => (
              <ControlActionButton
                key={action}
                action={action}
                label={action === "pass" ? passLabel : label}
                primary={primary}
                pressed={intent.action[action]}
                cancelToken={cancelToken}
                onPress={handleActionPress}
                onRelease={handleActionRelease}
                onShot={handleShot}
              />
            ))}
            {restartKind === "throw-in" && restartTeam === playerTeam
              ? restartReceivers.map((receiver) => (
                  <button
                    key={receiver.id}
                    type="button"
                    className="ngwu-restart-receiver"
                    aria-label={`Throw to teammate #${receiver.number}`}
                    aria-pressed={selectedRestartReceiverId === receiver.id}
                    onClick={() => {
                      onRestartReceiverSelect?.(receiver.id);
                      joystickActiveRef.current =
                        receiver.direction.x !== 0 ||
                        receiver.direction.y !== 0;
                      joystickMoveRef.current = receiver.direction;
                      emitIntent();
                    }}
                  >
                    #{receiver.number}
                  </button>
                ))
              : null}
          </div>
        </>
      ) : null}
      <p className="ngwu-control-hint">
        {restartKind === "throw-in"
          ? "Aim with the joystick, then use Throw In or press T."
          : restartKind
            ? "Aim with the joystick, then take the restart."
            : "Move with the joystick or WASD/arrow keys. Hold Shoot to charge; hold and swipe Shoot for a power shot."}
      </p>
    </div>
  );
}
