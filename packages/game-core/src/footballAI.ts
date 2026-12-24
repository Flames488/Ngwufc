import type {
  FootballActor,
  FootballBallState,
  FootballEngineState,
} from "./footballEngine.js";
import type { LocalActionIntent, LocalMoveIntent } from "./input.js";
import { IDLE_CONTROL_INTENT, normalizeMoveIntent } from "./input.js";
import type { PitchBounds } from "./playerEntity.js";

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
  bounds: PitchBounds,
  requestSecondDefender = false
): readonly FootballAIDecision[] {
  if (ball.status !== "inPlay") return [];

  const carrier = actors.find((actor) => actor.id === ball.carrierId);
  const pitchCenterY = (bounds.minY + bounds.maxY) / 2;
  const pressureTarget = carrier ?? ball.position;
  const controlledTeamPressingPlayer = nearestActorId(
    actors.filter(
      (actor) =>
        actor.teamId === controlledTeamId &&
        actor.id !== controlledPlayerId &&
        actor.role !== "goalkeeper"
    ),
    pressureTarget
  );
  const opposingPressingPlayer = nearestActorId(
    actors.filter(
      (actor) =>
        actor.teamId !== controlledTeamId && actor.role !== "goalkeeper"
    ),
    pressureTarget
  );
  const secondDefenderId =
    requestSecondDefender &&
    carrier !== undefined &&
    carrier.teamId !== controlledTeamId
      ? nearestActorId(
          actors.filter(
            (actor) =>
              actor.teamId === controlledTeamId &&
              actor.id !== controlledPlayerId &&
              actor.id !== controlledTeamPressingPlayer &&
              actor.role !== "goalkeeper"
          ),
          carrier
        )
      : null;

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
        bounds,
        controlledTeamPressingPlayer,
        opposingPressingPlayer,
        secondDefenderId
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
          ...IDLE_CONTROL_INTENT.action,
          shoot: nearGoal,
          tackle: opponentInReach,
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
  bounds: PitchBounds,
  controlledTeamPressingPlayer: string | null,
  opposingPressingPlayer: string | null,
  secondDefenderId: string | null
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

  if (actor.role === "goalkeeper") {
    return goalkeeperTarget(actor, ball, pitchCenterY, bounds);
  }

  if (
    actor.id === secondDefenderId &&
    carrier !== undefined &&
    carrier.teamId !== actor.teamId
  ) {
    return { x: carrier.x, y: carrier.y };
  }

  if (!carrier) {
    if (actor.teamId === controlledTeamId) {
        if (actor.id === controlledTeamPressingPlayer) return ball.position;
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

    if (actor.id === opposingPressingPlayer) return ball.position;
    return coverTarget(actor, ball.position, attackDirection, bounds);
  }

  if (carrier?.teamId === actor.teamId) {
    const lane = laneDirection(actor, carrier);
    const roleDepth =
      actor.role === "defender"
        ? -34
        : actor.role === "midfielder"
          ? 72
          : actor.role === "forward"
            ? 142
            : 110;
    const laneWidth =
      actor.role === "defender"
        ? 38
        : actor.role === "midfielder"
          ? 68
          : 96;
    return clampTarget(
      {
        x: carrier.x + attackDirection * roleDepth,
        y: carrier.y + lane * laneWidth,
      },
      actor.radius,
      bounds
    );
  }

  const pressingPlayer =
    actor.teamId === controlledTeamId
      ? controlledTeamPressingPlayer
      : opposingPressingPlayer;
  if (actor.id === pressingPlayer) {
    return { x: carrier.x, y: carrier.y };
  }

  return coverTarget(actor, carrier, attackDirection, bounds);
}

function coverTarget(
  actor: FootballActor,
  reference: { readonly x: number; readonly y: number; readonly id?: string },
  attackDirection: number,
  bounds: PitchBounds
) {
  const lane = laneDirection(actor, reference);
  const coverDepth =
    actor.role === "defender"
      ? 46
      : actor.role === "midfielder"
        ? 74
        : 96;
  const laneWidth = actor.role === "defender" ? 34 : 52;
  return clampTarget(
    {
      x: reference.x - attackDirection * coverDepth,
      y: reference.y + lane * laneWidth,
    },
    actor.radius,
    bounds
  );
}

function goalkeeperTarget(
  actor: FootballActor,
  ball: FootballBallState,
  pitchCenterY: number,
  bounds: PitchBounds
) {
  const isLeftKeeper = actor.teamId === "A";
  const goalLine = isLeftKeeper
    ? bounds.minX + actor.radius + 12
    : bounds.maxX - actor.radius - 12;
  const dangerRange = 190;
  const isBallNearGoal = isLeftKeeper
    ? ball.position.x <= goalLine + dangerRange
    : ball.position.x >= goalLine - dangerRange;
  const x = isBallNearGoal
    ? isLeftKeeper
      ? Math.max(goalLine, Math.min(goalLine + 90, ball.position.x))
      : Math.min(goalLine, Math.max(goalLine - 90, ball.position.x))
    : goalLine;
  const distanceToGoal = goalLine - ball.position.x;
  const travelSeconds =
    ball.velocity.x !== 0 ? distanceToGoal / ball.velocity.x : -1;
  const predictedY =
    travelSeconds > 0 && travelSeconds < 1.4
      ? ball.position.y + ball.velocity.y * travelSeconds
      : ball.position.y;

  return {
    x,
    y: clampTarget(
      { x, y: predictedY },
      actor.radius,
      {
        ...bounds,
        minY: Math.max(bounds.minY, pitchCenterY - 94),
        maxY: Math.min(bounds.maxY, pitchCenterY + 94),
      }
    ).y,
  };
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

function nearestActorId(
  actors: readonly FootballActor[],
  target: { readonly x: number; readonly y: number }
): string | null {
  if (actors.length === 0) return null;
  return nearestActor(actors, target).id;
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
