import type { LocalControlIntent } from "./input.js";
import type { MatchRestart, MatchState } from "./matchRules.js";
import type { LineupActor } from "./teamManagement.js";
import type { FootballEngineState, Vector2 } from "./footballEngine.js";
import type { RosterPlayer, TeamSide } from "./roster.js";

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

export interface OnlineActorSnapshot {
  readonly id: string;
  readonly teamId: TeamSide;
  readonly player: Pick<RosterPlayer, "number">;
  readonly role?: LineupActor["role"];
  readonly x: number;
  readonly y: number;
  readonly facing: Vector2;
}

export interface OnlineGameSnapshot {
  readonly actors: readonly OnlineActorSnapshot[];
  readonly engine: {
    readonly ball: {
      readonly position: Vector2;
      readonly carrierId: string | null;
      readonly height?: number;
    };
    readonly previousActorActions?: Readonly<
      Record<string, LocalControlIntent["action"]>
    >;
  };
  readonly match: Pick<
    MatchState,
    "phase" | "score" | "elapsedSeconds" | "restart"
  >;
  readonly controlledPlayerIds: Readonly<Record<TeamSide, string>>;
}

export interface OnlineRoomSnapshot {
  readonly code: string;
  readonly status: "waiting" | "playing";
  readonly serverTime: number;
  readonly seats: readonly OnlineSeat[];
  readonly game: OnlineGameSnapshot | null;
}

export interface OnlineRoomTick {
  readonly serverTime: number;
  readonly actors: readonly (readonly [x: number, y: number, facingX: number, facingY: number])[];
  readonly ball: readonly [
    x: number,
    y: number,
    carrierId: string | null,
    height?: number,
  ];
  readonly actorActions?: readonly LocalControlIntent["action"][];
  readonly phase: MatchState["phase"];
  readonly score: readonly [teamA: number, teamB: number];
  readonly elapsedSeconds: number;
  readonly restart: MatchRestart | null;
  readonly controlledPlayerIds: readonly [teamA: string, teamB: string];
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
  "throwIn",
] as const;
const REQUIRED_ACTION_KEYS = ACTION_KEYS.filter((key) => key !== "throwIn");

export function isLocalControlIntent(value: unknown): value is LocalControlIntent {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, ["move", "action"])
  ) {
    return false;
  }

  const move = value.move;
  const action = value.action;
  if (
    !isRecord(move) ||
    !hasOnlyKeys(move, ["x", "y"]) ||
    !isRecord(action) ||
    !hasOnlyAllowedKeys(action, ACTION_KEYS) ||
    !REQUIRED_ACTION_KEYS.every((key) => Object.hasOwn(action, key))
  ) {
    return false;
  }

  const { x, y } = move;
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
      (key === "throwIn" && action[key] === undefined) ||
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

function hasOnlyAllowedKeys(
  value: Record<string, unknown>,
  allowedKeys: readonly string[]
): boolean {
  return Object.keys(value).every((key) => allowedKeys.includes(key));
}
