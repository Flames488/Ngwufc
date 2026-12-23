export const PITCH_VIEWPORT = {
  width: 960,
  height: 540,
} as const;

export function toPitchOverlayPosition(x: number, y: number) {
  return { x, y: PITCH_VIEWPORT.height - y };
}
