import type { LocalControlIntent } from "./input.js";
import type { MatchState } from "./matchRules.js";
import type { LineupActor } from "./teamManagement.js";
import type { FootballEngineState } from "./footballEngine.js";
import type { TeamSide } from "./roster.js";

export interface OnlineSeat {
  readonly team: TeamSide;
  readonly connected: boolean;
}

export interface OnlineGameState {
  readonly actors: readonly LineupActor[];
  readonly engine: FootballEngineState;
  readonly match: MatchState;
  readonly controlledPlayerIds: Readonly<Record<TeamSide, string>>;
}

export interface OnlineRoomSnapshot {
  readonly code: string;
  readonly status: "waiting" | "playing";
  readonly serverTime: number;
  readonly seats: readonly OnlineSeat[];
  readonly game: OnlineGameState | null;
}

export interface OnlineSeatCredentials {
  readonly code: string;
  readonly team: TeamSide;
  readonly reconnectToken: string;
}

export type OnlineRoomResponse =
  | {
      readonly ok: true;
      readonly seat: OnlineSeatCredentials;
      readonly snapshot: OnlineRoomSnapshot;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

const ACTION_KEYS = [
  "pass",
  "through",
  "shoot",
  "shotPower",
  "powerShot",
  "tackle",
  "slide",
  "switch",
  "sprint",
  "secondDefender",
  "clear",
] as const;

export function isLocalControlIntent(value: unknown): value is LocalControlIntent {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, ["move", "action"]) ||
    !isRecord(value.move) ||
    !hasOnlyKeys(value.move, ["x", "y"]) ||
    !isRecord(value.action) ||
    !hasOnlyKeys(value.action, ACTION_KEYS)
  ) {
    return false;
  }

  const { x, y } = value.move;
  if (
    typeof x !== "number" ||
    !Number.isFinite(x) ||
    Math.abs(x) > 1 ||
    typeof y !== "number" ||
    !Number.isFinite(y) ||
    Math.abs(y) > 1
  ) {
    return false;
  }

  const action = value.action;
  if (
    typeof action.shotPower !== "number" ||
    !Number.isFinite(action.shotPower) ||
    action.shotPower < 0 ||
    action.shotPower > 1
  ) {
    return false;
  }

  return ACTION_KEYS.every(
    (key) =>
      key === "shotPower" ||
      typeof action[key] === "boolean"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(
  value: Record<string, unknown>,
  allowedKeys: readonly string[]
): boolean {
  const keys = Object.keys(value);
  return keys.length === allowedKeys.length && keys.every((key) => allowedKeys.includes(key));
}
