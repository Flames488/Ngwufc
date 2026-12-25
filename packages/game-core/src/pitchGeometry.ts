import { createPrototypeGoalMouths } from "./footballEngine.js";

export const FIELD_BOUNDS = {
  minX: 8,
  maxX: 952,
  minY: 8,
  maxY: 532,
} as const;

export const PROTOTYPE_GOALS = createPrototypeGoalMouths(FIELD_BOUNDS);
