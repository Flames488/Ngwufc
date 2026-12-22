import { createPrototypeGoalMouths } from "./footballEngine.js";

export const FIELD_BOUNDS = {
  minX: 28,
  maxX: 932,
  minY: 28,
  maxY: 512,
} as const;

export const PROTOTYPE_GOALS = createPrototypeGoalMouths(FIELD_BOUNDS);
