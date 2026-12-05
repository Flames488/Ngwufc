import type {
  FootballActor,
  FootballBallState,
  FootballEngineState,
} from "./footballEngine";
import type { LocalActionIntent, LocalMoveIntent } from "./input";
import { IDLE_CONTROL_INTENT, normalizeMoveIntent } from "./input";
import type { PitchBounds } from "./playerEntity";

export interface FootballAIDecision {
  readonly actorId: string;
  readonly move: LocalMoveIntent;
  readonly action: LocalActionIntent;
}

export function decideFootballAI(
  actors: readonly FootballActor[],
  ball: FootballBallState,
  controlledTeamId: string,
  controlledPlayerId: string,
  bounds: PitchBounds
): readonly FootballAIDecision[] {
  if (ball.status !== "inPlay") return [];

  const carrier = actors.find((actor) => actor.id === ball.carrierId);
  const pitchCenterY = (bounds.minY + bounds.maxY) / 2;

  return actors
    .filter((actor) => actor.id !== controlledPlayerId)
    .map((actor) => {
      const attackDirection = actor.teamId === controlledTeamId ? 1 : -1;
      const target = getTarget(
        actor,
        carrier,
        ball,
        controlledTeamId,
        attackDirection,
        pitchCenterY,
        bounds
      );
      const nearGoal =
        carrier?.id === actor.id &&
        (attackDirection > 0
          ? bounds.maxX - actor.x <= 180
          : actor.x - bounds.minX <= 180);
      const opponentInReach =
        carrier !== undefined &&
        carrier.teamId !== actor.teamId &&
        distanceSquared(actor, carrier) <=
          (actor.radius + carrier.radius + 20) ** 2;

      return {
        actorId: actor.id,
        move: moveToward(actor, target),
        action: {
          pass: false,
          shoot: nearGoal,
          tackle: opponentInReach,
          switch: false,
        },
      };
    });
}

export function selectControlledPlayerAfterPossessionChange(
  currentPlayerId: string,
  previousBall: FootballEngineState["ball"],
  nextBall: FootballBallState,
  actors: readonly FootballActor[],
  controlledTeamId: string
): string {
  if (nextBall.status !== "inPlay") return currentPlayerId;

  const teammates = actors.filter((actor) => actor.teamId === controlledTeamId);
  if (teammates.length === 0) return currentPlayerId;

  const carrier = actors.find((actor) => actor.id === nextBall.carrierId);
  if (carrier?.teamId === controlledTeamId) {
    if (previousBall.carrierId !== nextBall.carrierId) return carrier.id;
    return teammates.some((actor) => actor.id === currentPlayerId)
      ? currentPlayerId
      : carrier.id;
  }

  const possessionChanged =
    previousBall.carrierId !== nextBall.carrierId ||
    previousBall.lastTouchTeamId !== nextBall.lastTouchTeamId;
  if (possessionChanged) {
    const target = carrier ?? nextBall.position;
    return nearestActor(teammates, target).id;
  }

  return teammates.some((actor) => actor.id === currentPlayerId)
    ? currentPlayerId
    : nearestActor(teammates, nextBall.position).id;
}

function getTarget(
  actor: FootballActor,
  carrier: FootballActor | undefined,
  ball: FootballBallState,
  controlledTeamId: string,
  attackDirection: number,
  pitchCenterY: number,
  bounds: PitchBounds
) {
  if (carrier?.id === actor.id) {
    const goalX = attackDirection > 0 ? bounds.maxX : bounds.minX;
    const inShootingRange =
      attackDirection > 0
        ? bounds.maxX - actor.x <= 180
        : actor.x - bounds.minX <= 180;
    return inShootingRange
      ? { x: goalX, y: pitchCenterY }
      : {
          x: actor.x + attackDirection * 120,
          y: actor.y + (pitchCenterY - actor.y) * 0.18,
        };
  }

  if (carrier?.teamId === actor.teamId) {
    const lane = laneDirection(actor, carrier);
    return clampTarget(
      {
        x: carrier.x + attackDirection * 110,
        y: carrier.y + lane * 78,
      },
      actor.radius,
      bounds
    );
  }

  if (carrier) {
    if (actor.teamId !== controlledTeamId) {
      return { x: carrier.x, y: carrier.y };
    }
    const lane = laneDirection(actor, carrier);
    return clampTarget(
      {
        x: carrier.x - attackDirection * 88,
        y: carrier.y + lane * 52,
      },
      actor.radius,
      bounds
    );
  }

  if (actor.teamId !== controlledTeamId) {
    return ball.position;
  }

  const lane = laneDirection(actor, ball.position);
  return clampTarget(
    {
      x: ball.position.x - attackDirection * 96,
      y: ball.position.y + lane * 72,
    },
    actor.radius,
    bounds
  );
}

function laneDirection(
  actor: Pick<FootballActor, "id" | "y">,
  reference: { readonly id?: string; readonly y: number }
): number {
  if (actor.y !== reference.y) return actor.y < reference.y ? -1 : 1;
  return reference.id && actor.id.localeCompare(reference.id) < 0 ? -1 : 1;
}

function moveToward(
  actor: FootballActor,
  target: { readonly x: number; readonly y: number }
): LocalMoveIntent {
  if (distanceSquared(actor, target) <= 14 ** 2) {
    return IDLE_CONTROL_INTENT.move;
  }
  return normalizeMoveIntent(target.x - actor.x, target.y - actor.y);
}

function nearestActor(
  actors: readonly FootballActor[],
  target: { readonly x: number; readonly y: number }
): FootballActor {
  return [...actors].sort(
    (first, second) =>
      distanceSquared(first, target) - distanceSquared(second, target) ||
      first.id.localeCompare(second.id)
  )[0];
}

function clampTarget(
  target: { readonly x: number; readonly y: number },
  radius: number,
  bounds: PitchBounds
) {
  return {
    x: Math.max(bounds.minX + radius, Math.min(bounds.maxX - radius, target.x)),
    y: Math.max(bounds.minY + radius, Math.min(bounds.maxY - radius, target.y)),
  };
}

function distanceSquared(
  first: { readonly x: number; readonly y: number },
  second: { readonly x: number; readonly y: number }
): number {
  const dx = first.x - second.x;
  const dy = first.y - second.y;
  return dx * dx + dy * dy;
}
