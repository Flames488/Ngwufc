import type { LocalMoveIntent } from "./input.js";

export interface PlayerEntityState {
  x: number;
  y: number;
  radius: number;
}

export interface PitchBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export type PlayerAnimationState = "idle" | "running";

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
  obstacles: readonly PlayerEntityState[] = []
): PlayerEntityState {
  if (elapsedSeconds <= 0) return state;

  const magnitude = Math.hypot(move.x, move.y);
  const inputScale = magnitude > 1 ? 1 / magnitude : 1;
  const nextX = state.x + move.x * inputScale * speed * elapsedSeconds;
  const nextY = state.y + move.y * inputScale * speed * elapsedSeconds;

  let next = {
    ...state,
    x: Math.max(
      bounds.minX + state.radius,
      Math.min(bounds.maxX - state.radius, nextX)
    ),
    y: Math.max(
      bounds.minY + state.radius,
      Math.min(bounds.maxY - state.radius, nextY)
    ),
  };

  for (const obstacle of obstacles) {
    const dx = next.x - obstacle.x;
    const dy = next.y - obstacle.y;
    const minimumDistance = next.radius + obstacle.radius;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared >= minimumDistance * minimumDistance) continue;

    const distance = Math.sqrt(distanceSquared);
    const normalX = distance === 0 ? 1 : dx / distance;
    const normalY = distance === 0 ? 0 : dy / distance;
    const separation = minimumDistance - distance;
    next = {
      ...next,
      x: Math.max(
        bounds.minX + next.radius,
        Math.min(bounds.maxX - next.radius, next.x + normalX * separation)
      ),
      y: Math.max(
        bounds.minY + next.radius,
        Math.min(bounds.maxY - next.radius, next.y + normalY * separation)
      ),
    };
  }

  return next;
}
