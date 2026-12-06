export type ControlLayout = "standard" | "compact";

export interface ControlPreferences {
  readonly layout: ControlLayout;
  readonly buttonOpacity: number;
  readonly joystickSensitivity: number;
  readonly hapticsEnabled: boolean;
  readonly controlsVisible: boolean;
}

export const DEFAULT_CONTROL_PREFERENCES: ControlPreferences = {
  layout: "standard",
  buttonOpacity: 0.86,
  joystickSensitivity: 1,
  hapticsEnabled: true,
  controlsVisible: true,
};

const STORAGE_KEY = "ngwu-fc-control-preferences";

export function readControlPreferences(): ControlPreferences {
  if (typeof window === "undefined") {
    return { ...DEFAULT_CONTROL_PREFERENCES };
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return { ...DEFAULT_CONTROL_PREFERENCES };

    const value: unknown = JSON.parse(stored);
    if (!value || typeof value !== "object") {
      return { ...DEFAULT_CONTROL_PREFERENCES };
    }

    const saved = value as Partial<Record<keyof ControlPreferences, unknown>>;
    return {
      layout: saved.layout === "compact" ? "compact" : "standard",
      buttonOpacity:
        typeof saved.buttonOpacity === "number" &&
        Number.isFinite(saved.buttonOpacity)
          ? clamp(saved.buttonOpacity, 0.35, 1)
          : DEFAULT_CONTROL_PREFERENCES.buttonOpacity,
      joystickSensitivity:
        typeof saved.joystickSensitivity === "number" &&
        Number.isFinite(saved.joystickSensitivity)
          ? clamp(saved.joystickSensitivity, 0.5, 1.5)
          : DEFAULT_CONTROL_PREFERENCES.joystickSensitivity,
      hapticsEnabled:
        typeof saved.hapticsEnabled === "boolean"
          ? saved.hapticsEnabled
          : DEFAULT_CONTROL_PREFERENCES.hapticsEnabled,
      controlsVisible:
        typeof saved.controlsVisible === "boolean"
          ? saved.controlsVisible
          : DEFAULT_CONTROL_PREFERENCES.controlsVisible,
    };
  } catch (error: unknown) {
    console.warn("Unable to read NGWU FC control preferences:", error);
    return { ...DEFAULT_CONTROL_PREFERENCES };
  }
}

export function writeControlPreferences(
  preferences: ControlPreferences
): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch (error: unknown) {
    console.warn("Unable to save NGWU FC control preferences:", error);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
