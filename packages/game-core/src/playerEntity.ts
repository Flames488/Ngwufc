import type { LocalMoveIntent } from "./input.js";

export interface PlayerEntityState {
  x: number;
  y: number;
  radius: number;
  velocityX?: number;
  velocityY?: number;
  stamina?: number;
}

export interface PitchBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface PlayerFacing {
  readonly x: number;
  readonly y: number;
}

export type PlayerAnimationState = "idle" | "running";

const MAX_MOVEMENT_STEP_SECONDS = 0.1;
const PLAYER_ACCELERATION = 900;
const PLAYER_DECELERATION = 1_000;
const SPRINT_MULTIPLIER = 1.36;
const SPRINT_DRAIN_PER_SECOND = 0.2;
const STAMINA_RECOVERY_PER_SECOND = 0.13;
const TURN_RATE_RADIANS_PER_SECOND = 11;

export function getPlayerAnimationState(
  move: LocalMoveIntent
): PlayerAnimationState {
  return move.x === 0 && move.y === 0 ? "idle" : "running";
}

export function stepPlayerEntity(
  state: PlayerEntityState,
  move: LocalMoveIntent,
  elapsedSeconds: number,
  bounds: PitchBounds,
  speed = 170,
  obstacles: readonly PlayerEntityState[] = [],
  sprinting = false
): PlayerEntityState {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) return state;

  const delta = Math.min(elapsedSeconds, MAX_MOVEMENT_STEP_SECONDS);
  const magnitude = Math.hypot(move.x, move.y);
  const inputStrength = Math.min(1, magnitude);
  const stamina = clamp(state.stamina ?? 1, 0, 1);
  const canSprint = sprinting && inputStrength > 0 && stamina > 0;
  const nextStamina = canSprint
    ? Math.max(0, stamina - SPRINT_DRAIN_PER_SECOND * delta)
    : Math.min(1, stamina + STAMINA_RECOVERY_PER_SECOND * delta);
  const sprintScale = canSprint
    ? SPRINT_MULTIPLIER * (0.72 + 0.28 * stamina)
    : 1;
  const directionScale = magnitude > 1 ? 1 / magnitude : 1;
  const targetSpeed = speed * inputStrength * sprintScale;
  const targetVelocityX = move.x * directionScale * targetSpeed;
  const targetVelocityY = move.y * directionScale * targetSpeed;
  let velocityX = state.velocityX ?? 0;
  let velocityY = state.velocityY ?? 0;
  const differenceX = targetVelocityX - velocityX;
  const differenceY = targetVelocityY - velocityY;
  const difference = Math.hypot(differenceX, differenceY);
  if (difference > 0) {
    const acceleration =
      inputStrength > 0 ? PLAYER_ACCELERATION : PLAYER_DECELERATION;
    const adjustment = Math.min(difference, acceleration * delta);
    velocityX += (differenceX / difference) * adjustment;
    velocityY += (differenceY / difference) * adjustment;
  }

  const unclampedX = state.x + ((state.velocityX ?? 0) + velocityX) * delta / 2;
  const unclampedY = state.y + ((state.velocityY ?? 0) + velocityY) * delta / 2;
  let next: PlayerEntityState = {
    ...state,
    x: clamp(unclampedX, bounds.minX + state.radius, bounds.maxX - state.radius),
    y: clamp(unclampedY, bounds.minY + state.radius, bounds.maxY - state.radius),
    velocityX:
      unclampedX !== clamp(unclampedX, bounds.minX + state.radius, bounds.maxX - state.radius)
        ? 0
        : velocityX,
    velocityY:
      unclampedY !== clamp(unclampedY, bounds.minY + state.radius, bounds.maxY - state.radius)
        ? 0
        : velocityY,
    stamina: nextStamina,
  };

  for (const obstacle of obstacles) {
    const dx = next.x - obstacle.x;
    const dy = next.y - obstacle.y;
    const minimumDistance = next.radius + obstacle.radius;
    const distance = Math.hypot(dx, dy);
    if (distance >= minimumDistance) continue;

    const normalX = distance === 0 ? 1 : dx / distance;
    const normalY = distance === 0 ? 0 : dy / distance;
    const separation = minimumDistance - distance;
    next = {
      ...next,
      x: clamp(
        next.x + normalX * separation,
        bounds.minX + next.radius,
        bounds.maxX - next.radius
      ),
      y: clamp(
        next.y + normalY * separation,
        bounds.minY + next.radius,
        bounds.maxY - next.radius
      ),
    };
  }

  return next;
}

export function separatePlayerEntities<T extends PlayerEntityState>(
  entities: readonly T[],
  bounds: PitchBounds
): T[] {
  const separated = entities.map((entity) => ({ ...entity }));
  for (let pass = 0; pass < 3; pass += 1) {
    for (let firstIndex = 0; firstIndex < separated.length; firstIndex += 1) {
      const first = separated[firstIndex];
      if (!first) continue;
      for (let secondIndex = firstIndex + 1; secondIndex < separated.length; secondIndex += 1) {
        const second = separated[secondIndex];
        if (!second) continue;
        const dx = first.x - second.x;
        const dy = first.y - second.y;
        const minimumDistance = first.radius + second.radius;
        const distance = Math.hypot(dx, dy);
        if (distance >= minimumDistance) continue;

        const normalX = distance === 0 ? -1 : dx / distance;
        const normalY = distance === 0 ? 0 : dy / distance;
        const halfSeparation = (minimumDistance - distance) / 2;
        separated[firstIndex] = {
          ...first,
          x: clamp(
            first.x + normalX * halfSeparation,
            bounds.minX + first.radius,
            bounds.maxX - first.radius
          ),
          y: clamp(
            first.y + normalY * halfSeparation,
            bounds.minY + first.radius,
            bounds.maxY - first.radius
          ),
        };
        separated[secondIndex] = {
          ...second,
          x: clamp(
            second.x - normalX * halfSeparation,
            bounds.minX + second.radius,
            bounds.maxX - second.radius
          ),
          y: clamp(
            second.y - normalY * halfSeparation,
            bounds.minY + second.radius,
            bounds.maxY - second.radius
          ),
        };
      }
    }
  }
  return separated;
}

export function turnPlayerFacing(
  facing: PlayerFacing,
  move: LocalMoveIntent,
  elapsedSeconds: number
): PlayerFacing {
  const magnitude = Math.hypot(move.x, move.y);
  if (magnitude === 0 || !Number.isFinite(elapsedSeconds) || elapsedSeconds <= 0) {
    return facing;
  }

  const currentAngle = Math.atan2(facing.y, facing.x);
  const targetAngle = Math.atan2(move.y, move.x);
  const difference = Math.atan2(
    Math.sin(targetAngle - currentAngle),
    Math.cos(targetAngle - currentAngle)
  );
  const maxTurn = TURN_RATE_RADIANS_PER_SECOND *
    Math.min(elapsedSeconds, MAX_MOVEMENT_STEP_SECONDS);
  const angle = currentAngle + clamp(difference, -maxTurn, maxTurn);
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
