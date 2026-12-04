export interface LocalMoveIntent {
  readonly x: -1 | 0 | 1;
  readonly y: -1 | 0 | 1;
}

export interface LocalActionIntent {
  readonly pass: boolean;
  readonly shoot: boolean;
  readonly switch: boolean;
}

export interface LocalControlIntent {
  readonly move: LocalMoveIntent;
  readonly action: LocalActionIntent;
}

export const IDLE_CONTROL_INTENT: LocalControlIntent = {
  move: { x: 0, y: 0 },
  action: { pass: false, shoot: false, switch: false },
};

export function normalizeMoveIntent(
  horizontal: number,
  vertical: number
): LocalMoveIntent {
  const x = horizontal === 0 ? 0 : horizontal > 0 ? 1 : -1;
  const y = vertical === 0 ? 0 : vertical > 0 ? 1 : -1;
  return { x, y } as LocalMoveIntent;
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
