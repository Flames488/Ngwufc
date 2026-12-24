import type { TeamSide } from "./roster.js";
import type {
  FootballBallState,
  FootballEvent,
  FootballActor,
  Vector2,
} from "./footballEngine.js";
import type { PitchBounds } from "./playerEntity.js";

export type RestartKind = "kickoff" | "kick-in" | "corner" | "goal-kick";
export type MatchPhase = "restartPending" | "inPlay" | "finished";

export interface MatchRestart {
  readonly kind: RestartKind;
  readonly team: TeamSide;
  readonly position: Vector2;
}

export interface MatchState {
  readonly phase: MatchPhase;
  readonly score: Readonly<Record<TeamSide, number>>;
  readonly elapsedSeconds: number;
  readonly restart: MatchRestart | null;
  readonly restartCountdownSeconds: number | null;
  readonly lastEvent: string;
}

export const KICKOFF_COUNTDOWN_SECONDS = 3;

export function createMatchState(
  initialKickoffTeam: TeamSide,
  bounds: PitchBounds
): MatchState {
  return {
    phase: "restartPending",
    score: { A: 0, B: 0 },
    elapsedSeconds: 0,
    restart: {
      kind: "kickoff",
      team: initialKickoffTeam,
      position: centerOf(bounds),
    },
    restartCountdownSeconds: KICKOFF_COUNTDOWN_SECONDS,
    lastEvent: `Team ${initialKickoffTeam} kickoff`,
  };
}

export function advanceMatchClock(
  state: MatchState,
  elapsedSeconds: number
): MatchState {
  if (
    state.phase === "restartPending" &&
    state.restart?.kind === "kickoff" &&
    state.restartCountdownSeconds !== null &&
    Number.isFinite(elapsedSeconds) &&
    elapsedSeconds > 0
  ) {
    const remaining = Math.max(
      0,
      state.restartCountdownSeconds - elapsedSeconds
    );
    if (remaining === 0) {
      return startMatchRestart({
        ...state,
        restartCountdownSeconds: 0,
      });
    }
    return { ...state, restartCountdownSeconds: remaining };
  }

  if (
    state.phase !== "inPlay" ||
    !Number.isFinite(elapsedSeconds) ||
    elapsedSeconds <= 0
  ) {
    return state;
  }
  return { ...state, elapsedSeconds: state.elapsedSeconds + elapsedSeconds };
}

export function startMatchRestart(state: MatchState): MatchState {
  if (state.phase !== "restartPending" || !state.restart) return state;
  return {
    ...state,
    phase: "inPlay",
    restart: null,
    restartCountdownSeconds: null,
    lastEvent: `${state.restart.kind} · Team ${state.restart.team}`,
  };
}

export function finishMatch(state: MatchState): MatchState {
  if (state.phase === "finished") return state;
  return {
    ...state,
    phase: "finished",
    restart: null,
    restartCountdownSeconds: null,
    lastEvent: `Match ended · ${state.score.A}–${state.score.B}`,
  };
}

export function applyMatchEvents(
  state: MatchState,
  events: readonly FootballEvent[],
  ball: FootballBallState,
  bounds: PitchBounds,
  actors: readonly FootballActor[]
): MatchState {
  if (state.phase !== "inPlay") return state;
  const goal = events.find(
    (event): event is Extract<FootballEvent, { type: "goal-detected" }> =>
      event.type === "goal-detected"
  );
  if (goal) {
    const scoringTeam: TeamSide = goal.side === "right" ? "A" : "B";
    const restartingTeam = opposingTeam(scoringTeam);
    return {
      ...state,
      phase: "restartPending",
      score: {
        ...state.score,
        [scoringTeam]: state.score[scoringTeam] + 1,
      },
      restart: {
        kind: "kickoff",
        team: restartingTeam,
        position: centerOf(bounds),
      },
      restartCountdownSeconds: KICKOFF_COUNTDOWN_SECONDS,
      lastEvent: `Goal · Team ${scoringTeam} · Team ${restartingTeam} kickoff`,
    };
  }

  const out = events.find(
    (event): event is Extract<FootballEvent, { type: "ball-out" }> =>
      event.type === "ball-out"
  );
  if (!out) return state;

  const restart = getBoundaryRestart(out.side, out.position, ball, bounds, actors);
  return {
    ...state,
    phase: "restartPending",
    restart,
    restartCountdownSeconds: null,
    lastEvent: `${restart.kind} · Team ${restart.team}`,
  };
}

export function formatMatchClock(elapsedSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(elapsedSeconds));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getBoundaryRestart(
  side: Extract<FootballEvent, { type: "ball-out" }>["side"],
  position: Vector2,
  ball: FootballBallState,
  bounds: PitchBounds,
  actors: readonly FootballActor[]
): MatchRestart {
  const radius = ball.radius;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const attackTeam: TeamSide = side === "right" ? "A" : "B";
  const defendingTeam = opposingTeam(attackTeam);

  if (side === "top" || side === "bottom") {
    const team =
      ball.lastTouchTeamId === "A" || ball.lastTouchTeamId === "B"
        ? opposingTeam(ball.lastTouchTeamId)
        : nearestActorTeam(position, actors);
    return {
      kind: "kick-in",
      team,
      position: {
        x: clamp(position.x, bounds.minX + radius, bounds.maxX - radius),
        y:
          side === "top"
            ? bounds.minY + radius
            : bounds.maxY - radius,
      },
    };
  }

  if (ball.lastTouchTeamId === defendingTeam) {
    return {
      kind: "corner",
      team: attackTeam,
      position: {
        x: side === "left" ? bounds.minX + radius : bounds.maxX - radius,
        y:
          position.y <= centerY
            ? bounds.minY + radius
            : bounds.maxY - radius,
      },
    };
  }

  return {
    kind: "goal-kick",
    team: defendingTeam,
    position: {
      x:
        side === "left"
          ? bounds.minX + Math.max(radius, 80)
          : bounds.maxX - Math.max(radius, 80),
      y: centerY,
    },
  };
}

function nearestActorTeam(
  position: Vector2,
  actors: readonly FootballActor[]
): TeamSide {
  const nearest = actors.reduce<FootballActor | null>((current, actor) => {
    if (!current) return actor;
    return distanceSquared(position, actor) <
      distanceSquared(position, current)
      ? actor
      : current;
  }, null);
  return nearest?.teamId === "B" ? "B" : "A";
}

function centerOf(bounds: PitchBounds): Vector2 {
  return {
    x: (bounds.minX + bounds.maxX) / 2,
    y: (bounds.minY + bounds.maxY) / 2,
  };
}

function opposingTeam(team: TeamSide): TeamSide {
  return team === "A" ? "B" : "A";
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function distanceSquared(first: Vector2, second: Vector2): number {
  const dx = first.x - second.x;
  const dy = first.y - second.y;
  return dx * dx + dy * dy;
}
