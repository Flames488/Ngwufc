import {
  IDLE_CONTROL_INTENT,
  type LocalActionIntent,
  type LocalControlIntent,
} from "./input.js";
import type { PitchBounds } from "./playerEntity.js";

export interface Vector2 {
  readonly x: number;
  readonly y: number;
}

export type FootballFormation = "1-1-2" | "1-2-1";

function attackDirection(teamId: string, facing: Vector2): number {
  if (teamId === "A") return 1;
  if (teamId === "B") return -1;
  return facing.x < 0 ? -1 : 1;
}

export interface FootballActor {
  readonly id: string;
  readonly teamId: string;
  readonly role?:
    | "goalkeeper"
    | "outfield"
    | "defender"
    | "midfielder"
    | "forward";
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly facing: Vector2;
  readonly formation?: FootballFormation;
  readonly velocityX?: number;
  readonly velocityY?: number;
  readonly stamina?: number;
}

export interface FootballActorIntent {
  readonly actorId: string;
  readonly intent: LocalControlIntent;
}

export type BallStatus = "inPlay" | "out" | "goal";
export type PitchSide = "left" | "right" | "top" | "bottom";
export type RestartBallKind = "throw-in" | "corner" | "goal-kick";

export interface GoalMouth {
  readonly id: string;
  readonly side: "left" | "right";
  readonly minY: number;
  readonly maxY: number;
  readonly maxHeight?: number;
}

export interface FootballBallState {
  readonly position: Vector2;
  readonly velocity: Vector2;
  readonly height: number;
  readonly verticalVelocity: number;
  readonly radius: number;
  readonly carrierId: string | null;
  readonly lastTouchTeamId: string | null;
  readonly pickupBlockedPlayerId: string | null;
  readonly pickupBlockedSeconds: number;
  readonly acceleration: Vector2;
  readonly accelerationSeconds: number;
  readonly status: BallStatus;
}

export interface FootballEngineState {
  readonly ball: FootballBallState;
  readonly previousActions: LocalActionIntent;
  readonly previousActorActions: Readonly<Record<string, LocalActionIntent>>;
  readonly slideCooldownSecondsByPlayer: Readonly<Record<string, number>>;
}

export type FootballEvent =
  | {
      readonly type: "possession-changed";
      readonly playerId: string;
      readonly teamId: string;
      readonly previousPlayerId: string | null;
    }
  | {
      readonly type: "interception";
      readonly playerId: string;
      readonly teamId: string;
      readonly previousTeamId: string;
    }
  | {
      readonly type: "pass";
      readonly playerId: string;
      readonly teamId: string;
      readonly direction: Vector2;
    }
  | {
      readonly type: "shot";
      readonly playerId: string;
      readonly teamId: string;
      readonly direction: Vector2;
      readonly power: number;
      readonly powerShot: boolean;
    }
  | {
      readonly type: "through-pass";
      readonly playerId: string;
      readonly teamId: string;
      readonly targetPlayerId: string;
      readonly direction: Vector2;
    }
  | {
      readonly type: "slide-tackle";
      readonly playerId: string;
      readonly teamId: string;
      readonly targetId: string;
    }
  | {
      readonly type: "clearance";
      readonly playerId: string;
      readonly teamId: string;
      readonly direction: Vector2;
    }
  | {
      readonly type: "tackle";
      readonly playerId: string;
      readonly teamId: string;
      readonly targetId: string;
    }
  | {
      readonly type: "goal-detected";
      readonly goalId: string;
      readonly side: "left" | "right";
      readonly lastTouchTeamId: string | null;
      readonly position: Vector2;
    }
  | {
      readonly type: "ball-out";
      readonly side: PitchSide;
      readonly position: Vector2;
    };

export interface FootballStepResult {
  readonly state: FootballEngineState;
  readonly events: readonly FootballEvent[];
}

const BALL_FRICTION = 210;
const MAX_BALL_SPEED = 680;
const PASS_ACCELERATION = 2_500;
const SHOT_ACCELERATION = 5_800;
const POWER_SHOT_ACCELERATION = 7_200;
const CLEARANCE_ACCELERATION = 6_200;
const TACKLE_ACCELERATION = 2_800;
const SLIDE_TACKLE_ACCELERATION = 3_900;
const PASS_ACCELERATION_SECONDS = 0.1;
const SHOT_ACCELERATION_SECONDS = 0.1;
const POWER_SHOT_ACCELERATION_SECONDS = 0.16;
const CLEARANCE_ACCELERATION_SECONDS = 0.14;
const TACKLE_ACCELERATION_SECONDS = 0.07;
const SLIDE_TACKLE_ACCELERATION_SECONDS = 0.09;
const SLIDE_TACKLE_COOLDOWN_SECONDS = 1.25;
const MIN_POWER_SHOT_CHARGE = 0.65;
const PICKUP_BLOCK_SECONDS = 0.18;
const TACKLE_REACH = 20;
const SLIDE_TACKLE_REACH = 52;
const BALL_RADIUS = 9;
const MAX_FRAME_SECONDS = 0.25;
const MAX_SUBSTEP_SECONDS = 1 / 120;
const BALL_GRAVITY = 900;
const BALL_BOUNCE_DAMPING = 0.42;
const BALL_CONTROL_HEIGHT = 24;
const GOAL_CROSSBAR_HEIGHT = 76;
const ZERO: Vector2 = { x: 0, y: 0 };

export function createFootballEngineState(
  position: Vector2 = { x: 480, y: 270 },
  radius = BALL_RADIUS
): FootballEngineState {
  return {
    ball: {
      position: { ...position },
      velocity: ZERO,
      height: 0,
      verticalVelocity: 0,
      radius,
      carrierId: null,
      lastTouchTeamId: null,
      pickupBlockedPlayerId: null,
      pickupBlockedSeconds: 0,
      acceleration: ZERO,
      accelerationSeconds: 0,
      status: "inPlay",
    },
    previousActions: {
      ...IDLE_CONTROL_INTENT.action,
    },
    previousActorActions: {},
    slideCooldownSecondsByPlayer: {},
  };
}

export function resetBallForRestart(
  state: FootballEngineState,
  position: Vector2
): FootballEngineState {
  return {
    ...state,
    ball: createFootballEngineState(position, state.ball.radius).ball,
  };
}

export function releaseRestartBall(
  state: FootballEngineState,
  actor: FootballActor,
  kind: RestartBallKind,
  requestedDirection: Vector2,
  targetPosition?: Vector2
): FootballEngineState {
  const targetDirection =
    targetPosition === undefined
      ? requestedDirection
      : {
          x: targetPosition.x - actor.x,
          y: targetPosition.y - actor.y,
        };
  const direction = normalize(targetDirection, normalize(actor.facing));
  const defaultLaunch = {
    "throw-in": { speed: 185, verticalVelocity: 340 },
    corner: { speed: 285, verticalVelocity: 300 },
    "goal-kick": { speed: 370, verticalVelocity: 125 },
  }[kind];
  const targetDistance =
    targetPosition === undefined
      ? 0
      : Math.hypot(targetPosition.x - actor.x, targetPosition.y - actor.y);
  const throwFlightSeconds = 0.75;
  const launch =
    kind === "throw-in" && targetDistance > 0
      ? {
          speed: Math.min(
            MAX_BALL_SPEED,
            Math.max(
              defaultLaunch.speed,
              targetDistance / throwFlightSeconds +
                (BALL_FRICTION * throwFlightSeconds) / 2
            )
          ),
          verticalVelocity: (BALL_GRAVITY * throwFlightSeconds) / 2,
        }
      : defaultLaunch;

  return {
    ...state,
    previousActions: {
      ...IDLE_CONTROL_INTENT.action,
      ...(kind === "throw-in" ? { throwIn: true } : {}),
    },
    ball: {
      ...state.ball,
      velocity: {
        x: direction.x * launch.speed,
        y: direction.y * launch.speed,
      },
      height: 0,
      verticalVelocity: launch.verticalVelocity,
      carrierId: null,
      lastTouchTeamId: actor.teamId,
      pickupBlockedPlayerId: actor.id,
      pickupBlockedSeconds: 0.45,
      acceleration: ZERO,
      accelerationSeconds: 0,
      status: "inPlay",
    },
  };
}

export function createPrototypeGoalMouths(
  bounds: PitchBounds,
  heightRatio = 0.2
): readonly GoalMouth[] {
  const ratio = Math.max(0, Math.min(1, heightRatio));
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const halfHeight = ((bounds.maxY - bounds.minY) * ratio) / 2;

  return [
    {
      id: "prototype-left-goal",
      side: "left",
      minY: centerY - halfHeight,
      maxY: centerY + halfHeight,
      maxHeight: GOAL_CROSSBAR_HEIGHT,
    },
    {
      id: "prototype-right-goal",
      side: "right",
      minY: centerY - halfHeight,
      maxY: centerY + halfHeight,
      maxHeight: GOAL_CROSSBAR_HEIGHT,
    },
  ];
}

export function stepFootballEngine(
  state: FootballEngineState,
  actors: readonly FootballActor[],
  controlledPlayerId: string,
  intent: LocalControlIntent,
  elapsedSeconds: number,
  bounds: PitchBounds,
  goals: readonly GoalMouth[] = [],
  actorIntents: readonly FootballActorIntent[] = []
): FootballStepResult {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) {
    return { state, events: [] };
  }

  const previousActions = { ...intent.action };
  const events: FootballEvent[] = [];
  let ball = state.ball;
  const previousActorActions: Record<string, LocalActionIntent> = {};
  const stepSeconds = Math.min(elapsedSeconds, MAX_FRAME_SECONDS);
  const slideCooldownSecondsByPlayer = Object.fromEntries(
    Object.entries(state.slideCooldownSecondsByPlayer).flatMap(
      ([playerId, seconds]) => {
        const remaining = Math.max(0, seconds - stepSeconds);
        return remaining > 0 ? [[playerId, remaining]] : [];
      }
    )
  );

  if (ball.status === "inPlay") {
    const orderedActorIntents = [
      ...actorIntents
        .filter((actorIntent) => actorIntent.actorId !== controlledPlayerId)
        .sort((first, second) =>
          first.actorId.localeCompare(second.actorId)
        ),
    ];

    for (const actorIntent of orderedActorIntents) {
      previousActorActions[actorIntent.actorId] = {
        ...actorIntent.intent.action,
      };
    }

    const controls: FootballActorIntent[] = [
      { actorId: controlledPlayerId, intent },
      ...orderedActorIntents,
    ];
    for (const actorControl of controls) {
      const actor = actors.find(
        (candidate) => candidate.id === actorControl.actorId
      );
      if (!actor) continue;

      const previous =
        actorControl.actorId === controlledPlayerId
          ? state.previousActions
          : state.previousActorActions[actorControl.actorId] ??
            IDLE_CONTROL_INTENT.action;
      const pressed = (action: keyof LocalActionIntent) =>
        actorControl.intent.action[action] && !previous[action];

      if (pressed("slide")) {
        if (!(slideCooldownSecondsByPlayer[actor.id] > 0)) {
          ball = applySlideTackle(ball, actors, actor, events);
          slideCooldownSecondsByPlayer[actor.id] =
            SLIDE_TACKLE_COOLDOWN_SECONDS;
        }
      } else if (pressed("tackle")) {
        ball = applyTackle(ball, actors, actor, events);
      } else if (pressed("clear")) {
        ball = applyClearance(ball, actors, actor, bounds, events);
      } else if (pressed("shoot")) {
        const power = Number.isFinite(actorControl.intent.action.shotPower)
          ? clamp(actorControl.intent.action.shotPower, 0, 1)
          : 0.35;
        const powerShot =
          actorControl.intent.action.powerShot &&
          power >= MIN_POWER_SHOT_CHARGE;
        if (
          ball.carrierId === actor.id &&
          (!actorControl.intent.action.powerShot || powerShot)
        ) {
          const direction = normalize(actor.facing);
          ball = kickBall(
            ball,
            actor,
            powerShot
              ? POWER_SHOT_ACCELERATION * (0.65 + power * 0.45)
              : SHOT_ACCELERATION * (0.65 + power * 0.7),
            powerShot
              ? POWER_SHOT_ACCELERATION_SECONDS
              : SHOT_ACCELERATION_SECONDS * (0.75 + power * 0.5),
            direction,
            powerShot ? 320 : 160 + power * 40
          );
          events.push({
            type: "shot",
            playerId: actor.id,
            teamId: actor.teamId,
            direction,
            power,
            powerShot,
          });
        }
      } else if (pressed("through")) {
        const target = findThroughTarget(actor, actors, bounds);
        if (ball.carrierId === actor.id && target) {
          const direction = normalize({
            x: target.position.x - ball.position.x,
            y: target.position.y - ball.position.y,
          });
          ball = kickBall(
            ball,
            actor,
            PASS_ACCELERATION,
            PASS_ACCELERATION_SECONDS * 1.35,
            direction,
            115
          );
          events.push({
            type: "through-pass",
            playerId: actor.id,
            teamId: actor.teamId,
            targetPlayerId: target.player.id,
            direction,
          });
        }
      } else if (
        pressed("pass") &&
        ball.carrierId === actor.id
      ) {
        ball = kickBall(
          ball,
          actor,
          PASS_ACCELERATION,
          PASS_ACCELERATION_SECONDS,
          normalize(actor.facing),
          38
        );
        events.push({
          type: "pass",
          playerId: actor.id,
          teamId: actor.teamId,
          direction: normalize(actor.facing),
        });
      }
    }

    const stepSeconds = Math.min(elapsedSeconds, MAX_FRAME_SECONDS);
    const substepCount = Math.max(
      1,
      Math.ceil(stepSeconds / MAX_SUBSTEP_SECONDS)
    );
    const substep = stepSeconds / substepCount;

    for (let index = 0; index < substepCount; index += 1) {
      ball = stepBall(ball, actors, substep, bounds, goals, events);
      if (ball.status !== "inPlay") break;
    }
  }

  return {
    state: {
      ball,
      previousActions,
      previousActorActions,
      slideCooldownSecondsByPlayer,
    },
    events,
  };
}

function findThroughTarget(
  actor: FootballActor,
  actors: readonly FootballActor[],
  bounds: PitchBounds
): { player: FootballActor; position: Vector2 } | null {
  const direction = attackDirection(actor.teamId, actor.facing);
  const pitchWidth = bounds.maxX - bounds.minX;
  const candidate = actors
    .filter(
      (teammate) =>
        teammate.teamId === actor.teamId &&
        teammate.id !== actor.id &&
        teammate.role !== "goalkeeper"
    )
    .map((teammate) => ({
      player: teammate,
      forwardDistance: (teammate.x - actor.x) * direction,
      lateralDistance: Math.abs(teammate.y - actor.y),
    }))
    .filter(
      ({ forwardDistance, lateralDistance }) =>
        forwardDistance >= 28 &&
        forwardDistance <= pitchWidth * 0.55 &&
        lateralDistance <= pitchWidth * 0.3
    )
    .sort(
      (first, second) =>
        first.forwardDistance + first.lateralDistance * 0.8 -
          (second.forwardDistance + second.lateralDistance * 0.8) ||
        first.player.id.localeCompare(second.player.id)
    )[0];

  if (!candidate) return null;
  return {
    player: candidate.player,
    position: {
      x: clamp(
        candidate.player.x + direction * 92,
        bounds.minX + actor.radius,
        bounds.maxX - actor.radius
      ),
      y: clamp(
        candidate.player.y,
        bounds.minY + actor.radius,
        bounds.maxY - actor.radius
      ),
    },
  };
}

function applySlideTackle(
  ball: FootballBallState,
  actors: readonly FootballActor[],
  tackler: FootballActor,
  events: FootballEvent[]
): FootballBallState {
  if (!ball.carrierId || ball.carrierId === tackler.id) return ball;
  const target = actors.find((actor) => actor.id === ball.carrierId);
  if (
    !target ||
    target.teamId === tackler.teamId ||
    distanceSquared(tackler, target) >
      (tackler.radius + target.radius + SLIDE_TACKLE_REACH) ** 2
  ) {
    return ball;
  }

  const direction = normalize(
    { x: target.x - tackler.x, y: target.y - tackler.y },
    tackler.facing
  );
  events.push({
    type: "slide-tackle",
    playerId: tackler.id,
    teamId: tackler.teamId,
    targetId: target.id,
  });
  return {
    ...ball,
    velocity: ZERO,
    carrierId: null,
    lastTouchTeamId: tackler.teamId,
    pickupBlockedPlayerId: target.id,
    pickupBlockedSeconds: PICKUP_BLOCK_SECONDS,
    acceleration: {
      x: direction.x * SLIDE_TACKLE_ACCELERATION,
      y: direction.y * SLIDE_TACKLE_ACCELERATION,
    },
    accelerationSeconds: SLIDE_TACKLE_ACCELERATION_SECONDS,
  };
}

function applyClearance(
  ball: FootballBallState,
  actors: readonly FootballActor[],
  actor: FootballActor,
  bounds: PitchBounds,
  events: FootballEvent[]
): FootballBallState {
  const directionX = attackDirection(actor.teamId, actor.facing);
  const inDefensiveThird =
    directionX > 0
      ? actor.x <= bounds.minX + (bounds.maxX - bounds.minX) * 0.35
      : actor.x >= bounds.maxX - (bounds.maxX - bounds.minX) * 0.35;
  const carrier = actors.find((candidate) => candidate.id === ball.carrierId);
  const hasTeammatePossession =
    carrier !== undefined && carrier.teamId === actor.teamId;
  const withinReach =
    distanceSquared(actor, ball.position) <=
    (actor.radius + ball.radius + 32) ** 2;
  if (!inDefensiveThird || hasTeammatePossession || !withinReach) return ball;

  const direction = { x: directionX, y: 0 };
  events.push({
    type: "clearance",
    playerId: actor.id,
    teamId: actor.teamId,
    direction,
  });
  return kickBall(
    ball,
    actor,
    CLEARANCE_ACCELERATION,
    CLEARANCE_ACCELERATION_SECONDS,
    direction,
    220
  );
}

function kickBall(
  ball: FootballBallState,
  actor: FootballActor,
  accelerationPower: number,
  accelerationSeconds: number,
  kickDirection = normalize(actor.facing),
  verticalVelocity = 0
): FootballBallState {
  const offset = actor.radius + ball.radius + 4;

  return {
    ...ball,
    position: {
      x: actor.x + kickDirection.x * offset,
      y: actor.y + kickDirection.y * offset,
    },
    velocity: ZERO,
    height: 0,
    verticalVelocity,
    carrierId: null,
    lastTouchTeamId: actor.teamId,
    pickupBlockedPlayerId: actor.id,
    pickupBlockedSeconds: PICKUP_BLOCK_SECONDS,
    acceleration: {
      x: kickDirection.x * accelerationPower,
      y: kickDirection.y * accelerationPower,
    },
    accelerationSeconds,
  };
}

function applyTackle(
  ball: FootballBallState,
  actors: readonly FootballActor[],
  tackler: FootballActor,
  events: FootballEvent[]
): FootballBallState {
  if (!ball.carrierId || ball.carrierId === tackler.id) return ball;

  const target = actors.find((actor) => actor.id === ball.carrierId);
  if (
    !target ||
    target.teamId === tackler.teamId ||
    distanceSquared(tackler, target) >
      (tackler.radius + target.radius + TACKLE_REACH) ** 2
  ) {
    return ball;
  }

  const direction = normalize(
    { x: target.x - tackler.x, y: target.y - tackler.y },
    tackler.facing
  );
  events.push({
    type: "tackle",
    playerId: tackler.id,
    teamId: tackler.teamId,
    targetId: target.id,
  });

  return {
    ...ball,
    velocity: ZERO,
    carrierId: null,
    lastTouchTeamId: tackler.teamId,
    pickupBlockedPlayerId: target.id,
    pickupBlockedSeconds: PICKUP_BLOCK_SECONDS,
    acceleration: {
      x: direction.x * TACKLE_ACCELERATION,
      y: direction.y * TACKLE_ACCELERATION,
    },
    accelerationSeconds: TACKLE_ACCELERATION_SECONDS,
  };
}

function stepBall(
  ball: FootballBallState,
  actors: readonly FootballActor[],
  elapsedSeconds: number,
  bounds: PitchBounds,
  goals: readonly GoalMouth[],
  events: FootballEvent[]
): FootballBallState {
  if (ball.carrierId) {
    const carrier = actors.find((actor) => actor.id === ball.carrierId);
    if (carrier) {
      return {
        ...ball,
        position: followPosition(carrier, ball.radius, bounds),
        velocity: ZERO,
        height: 0,
        verticalVelocity: 0,
        acceleration: ZERO,
        accelerationSeconds: 0,
      };
    }

    ball = { ...ball, carrierId: null, velocity: ZERO };
  }

  const pickupBlockedSeconds = Math.max(
    0,
    ball.pickupBlockedSeconds - elapsedSeconds
  );
  const pickupBlockedPlayerId =
    pickupBlockedSeconds > 0 ? ball.pickupBlockedPlayerId : null;

  const acceleratedSeconds = Math.min(
    elapsedSeconds,
    ball.accelerationSeconds
  );
  let velocity = {
    x: ball.velocity.x + ball.acceleration.x * acceleratedSeconds,
    y: ball.velocity.y + ball.acceleration.y * acceleratedSeconds,
  };
  let accelerationSeconds = Math.max(
    0,
    ball.accelerationSeconds - acceleratedSeconds
  );

  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed > MAX_BALL_SPEED) {
    const scale = MAX_BALL_SPEED / speed;
    velocity = { x: velocity.x * scale, y: velocity.y * scale };
  }

  const currentSpeed = Math.hypot(velocity.x, velocity.y);
  const nextSpeed = Math.max(
    0,
    currentSpeed - BALL_FRICTION * elapsedSeconds
  );
  if (currentSpeed > 0) {
    const scale = nextSpeed / currentSpeed;
    velocity = { x: velocity.x * scale, y: velocity.y * scale };
  }
  if (nextSpeed === 0) accelerationSeconds = 0;

  let height = ball.height ?? 0;
  let verticalVelocity = ball.verticalVelocity ?? 0;
  if (height > 0 || verticalVelocity > 0) {
    const incomingVerticalVelocity = verticalVelocity;
    verticalVelocity -= BALL_GRAVITY * elapsedSeconds;
    const nextHeight =
      height + incomingVerticalVelocity * elapsedSeconds -
      (BALL_GRAVITY * elapsedSeconds * elapsedSeconds) / 2;
    if (nextHeight <= 0) {
      height = 0;
      verticalVelocity =
        Math.abs(verticalVelocity) > 36
          ? Math.abs(verticalVelocity) * BALL_BOUNCE_DAMPING
          : 0;
    } else {
      height = nextHeight;
    }
  }

  const nextPosition = {
    x: ball.position.x + velocity.x * elapsedSeconds,
    y: ball.position.y + velocity.y * elapsedSeconds,
  };
  const crossing = findBoundaryCrossing(
    ball.position,
    nextPosition,
    ball.radius,
    bounds
  );

  if (crossing) {
    const goal =
      crossing.side === "left" || crossing.side === "right"
        ? goals.find(
            (mouth) =>
              mouth.side === crossing.side &&
              crossing.position.y - ball.radius >= mouth.minY &&
              crossing.position.y + ball.radius <= mouth.maxY
          )
        : undefined;

    if (goal && height <= (goal.maxHeight ?? GOAL_CROSSBAR_HEIGHT)) {
      events.push({
        type: "goal-detected",
        goalId: goal.id,
        side: goal.side,
        lastTouchTeamId: ball.lastTouchTeamId,
        position: crossing.position,
      });
      return {
        ...ball,
        position: crossing.position,
        velocity: ZERO,
        height,
        verticalVelocity,
        carrierId: null,
        acceleration: ZERO,
        accelerationSeconds: 0,
        pickupBlockedPlayerId: null,
        pickupBlockedSeconds: 0,
        status: "goal",
      };
    }

    if (
      goal &&
      height <= (goal.maxHeight ?? GOAL_CROSSBAR_HEIGHT) + ball.radius * 2
    ) {
      return {
        ...ball,
        position: {
          x:
            crossing.side === "left"
              ? bounds.minX + ball.radius
              : bounds.maxX - ball.radius,
          y: crossing.position.y,
        },
        velocity: { x: -velocity.x * 0.48, y: velocity.y * 0.45 },
        height: goal.maxHeight ?? GOAL_CROSSBAR_HEIGHT,
        verticalVelocity: -Math.abs(verticalVelocity) * 0.4,
        carrierId: null,
        acceleration: ZERO,
        accelerationSeconds: 0,
        pickupBlockedPlayerId: null,
        pickupBlockedSeconds: 0,
      };
    }

    events.push({
      type: "ball-out",
      side: crossing.side,
      position: crossing.position,
    });
    return {
      ...ball,
      position: crossing.position,
      velocity: ZERO,
      carrierId: null,
      acceleration: ZERO,
      accelerationSeconds: 0,
      pickupBlockedPlayerId: null,
      pickupBlockedSeconds: 0,
      status: "out",
    };
  }

  let nextBall: FootballBallState = {
    ...ball,
    position: nextPosition,
    velocity,
    height,
    verticalVelocity,
    acceleration:
      accelerationSeconds > 0 ? ball.acceleration : ZERO,
    accelerationSeconds,
    pickupBlockedPlayerId,
    pickupBlockedSeconds,
  };

  if (!pickupBlockedSeconds && height <= BALL_CONTROL_HEIGHT) {
    const receiver = findClosestReceiver(nextBall, actors);
    if (receiver) {
      const previousTeamId = nextBall.lastTouchTeamId;
      const previousPlayerId = nextBall.carrierId;
      nextBall = {
        ...nextBall,
        velocity: ZERO,
        carrierId: receiver.id,
        acceleration: ZERO,
        accelerationSeconds: 0,
        pickupBlockedPlayerId: null,
        pickupBlockedSeconds: 0,
      };
      events.push({
        type: "possession-changed",
        playerId: receiver.id,
        teamId: receiver.teamId,
        previousPlayerId,
      });
      if (previousTeamId && previousTeamId !== receiver.teamId) {
        events.push({
          type: "interception",
          playerId: receiver.id,
          teamId: receiver.teamId,
          previousTeamId,
        });
      }
    }
  }

  return nextBall;
}

function findClosestReceiver(
  ball: FootballBallState,
  actors: readonly FootballActor[]
): FootballActor | undefined {
  let closest: FootballActor | undefined;
  let closestDistance = Number.POSITIVE_INFINITY;

  for (const actor of actors) {
    if (actor.id === ball.pickupBlockedPlayerId) continue;

    const distance = distanceSquared(
      ball.position,
      { x: actor.x, y: actor.y }
    );
    if (distance > (actor.radius + ball.radius) ** 2) continue;
    if (distance < closestDistance) {
      closest = actor;
      closestDistance = distance;
    }
  }

  return closest;
}

function followPosition(
  actor: FootballActor,
  ballRadius: number,
  bounds: PitchBounds
): Vector2 {
  const direction = normalize(actor.facing);
  const offset = actor.radius + ballRadius + 4;

  return {
    x: clamp(
      actor.x + direction.x * offset,
      bounds.minX - ballRadius,
      bounds.maxX + ballRadius
    ),
    y: clamp(
      actor.y + direction.y * offset,
      bounds.minY - ballRadius,
      bounds.maxY + ballRadius
    ),
  };
}

interface BoundaryCrossing {
  readonly side: PitchSide;
  readonly time: number;
  readonly position: Vector2;
}

function findBoundaryCrossing(
  from: Vector2,
  to: Vector2,
  radius: number,
  bounds: PitchBounds
): BoundaryCrossing | undefined {
  const left = bounds.minX - radius;
  const right = bounds.maxX + radius;
  const top = bounds.minY - radius;
  const bottom = bounds.maxY + radius;
  const candidates: BoundaryCrossing[] = [];

  if (to.x < left) {
    const time = crossingTime(from.x, to.x, left);
    candidates.push({
      side: "left",
      time,
      position: interpolate(from, to, time, left, "x"),
    });
  }
  if (to.x > right) {
    const time = crossingTime(from.x, to.x, right);
    candidates.push({
      side: "right",
      time,
      position: interpolate(from, to, time, right, "x"),
    });
  }
  if (to.y < top) {
    const time = crossingTime(from.y, to.y, top);
    candidates.push({
      side: "top",
      time,
      position: interpolate(from, to, time, top, "y"),
    });
  }
  if (to.y > bottom) {
    const time = crossingTime(from.y, to.y, bottom);
    candidates.push({
      side: "bottom",
      time,
      position: interpolate(from, to, time, bottom, "y"),
    });
  }

  return candidates.sort((a, b) => a.time - b.time)[0];
}

function crossingTime(from: number, to: number, boundary: number): number {
  if (to === from) return 0;
  return clamp((boundary - from) / (to - from), 0, 1);
}

function interpolate(
  from: Vector2,
  to: Vector2,
  time: number,
  boundary: number,
  axis: "x" | "y"
): Vector2 {
  const position = {
    x: from.x + (to.x - from.x) * time,
    y: from.y + (to.y - from.y) * time,
  };
  return { ...position, [axis]: boundary };
}

function normalize(vector: Vector2, fallback: Vector2 = { x: 1, y: 0 }): Vector2 {
  const length = Math.hypot(vector.x, vector.y);
  if (!Number.isFinite(length) || length === 0) {
    const fallbackLength = Math.hypot(fallback.x, fallback.y);
    return fallbackLength > 0
      ? { x: fallback.x / fallbackLength, y: fallback.y / fallbackLength }
      : { x: 1, y: 0 };
  }
  return { x: vector.x / length, y: vector.y / length };
}

function distanceSquared(
  first: Pick<FootballActor, "x" | "y"> | Vector2,
  second: Pick<FootballActor, "x" | "y"> | Vector2
): number {
  const dx = first.x - second.x;
  const dy = first.y - second.y;
  return dx * dx + dy * dy;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
