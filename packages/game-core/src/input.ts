export interface LocalMoveIntent {
  readonly x: number;
  readonly y: number;
}

export interface LocalActionIntent {
  readonly pass: boolean;
  readonly through: boolean;
  readonly shoot: boolean;
  readonly shotPower: number;
  readonly powerShot: boolean;
  readonly tackle: boolean;
  readonly slide: boolean;
  readonly switch: boolean;
  readonly sprint: boolean;
  readonly secondDefender: boolean;
  readonly clear: boolean;
  readonly throwIn?: boolean;
}

export type GameplayAction =
  | "pass"
  | "through"
  | "shoot"
  | "tackle"
  | "slide"
  | "switch"
  | "sprint"
  | "secondDefender"
  | "clear"
  | "throwIn";

export interface LocalControlIntent {
  readonly move: LocalMoveIntent;
  readonly action: LocalActionIntent;
}

export const IDLE_CONTROL_INTENT: LocalControlIntent = {
  move: { x: 0, y: 0 },
  action: {
    pass: false,
    through: false,
    shoot: false,
    shotPower: 0,
    powerShot: false,
    tackle: false,
    slide: false,
    switch: false,
    sprint: false,
    secondDefender: false,
    clear: false,
  },
};

export function normalizeMoveIntent(
  horizontal: number,
  vertical: number
): LocalMoveIntent {
  if (!Number.isFinite(horizontal) || !Number.isFinite(vertical)) {
    return IDLE_CONTROL_INTENT.move;
  }
  const magnitude = Math.hypot(horizontal, vertical);
  if (magnitude === 0) return IDLE_CONTROL_INTENT.move;
  const scale = magnitude > 1 ? 1 / magnitude : 1;
  return { x: horizontal * scale, y: vertical * scale };
}

export function moveIntentFromKey(key: string): LocalMoveIntent | null {
  switch (key.toLowerCase()) {
    case "arrowleft":
    case "a":
      return normalizeMoveIntent(-1, 0);
    case "arrowright":
    case "d":
      return normalizeMoveIntent(1, 0);
    case "arrowup":
    case "w":
      return normalizeMoveIntent(0, -1);
    case "arrowdown":
    case "s":
      return normalizeMoveIntent(0, 1);
    default:
      return null;
  }
}

export function analogMoveIntent(
  horizontal: number,
  vertical: number,
  deadZone = 0.14,
  sensitivity = 1
): LocalMoveIntent {
  const magnitude = Math.hypot(horizontal, vertical);
  if (
    !Number.isFinite(magnitude) ||
    !Number.isFinite(deadZone) ||
    !Number.isFinite(sensitivity) ||
    magnitude <= Math.max(0, Math.min(0.95, deadZone))
  ) {
    return IDLE_CONTROL_INTENT.move;
  }

  const normalizedDeadZone = Math.max(0, Math.min(0.95, deadZone));
  const adjustedMagnitude = Math.min(
    1,
    ((Math.min(1, magnitude) - normalizedDeadZone) /
      (1 - normalizedDeadZone)) *
      Math.max(0.1, Math.min(2, sensitivity))
  );
  return normalizeMoveIntent(
    (horizontal / magnitude) * adjustedMagnitude,
    (vertical / magnitude) * adjustedMagnitude
  );
}

export function actionIntentFromKey(key: string): GameplayAction | null {
  switch (key.toLowerCase()) {
    case " ":
    case "p":
      return "pass";
    case "g":
      return "through";
    case "f":
      return "shoot";
    case "e":
      return "tackle";
    case "x":
      return "slide";
    case "q":
      return "switch";
    case "shift":
      return "sprint";
    case "c":
      return "secondDefender";
    case "r":
      return "clear";
    case "t":
      return "throwIn";
    default:
      return null;
  }
}
