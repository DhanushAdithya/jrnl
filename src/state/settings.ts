export type ThemeName = "system" | "light" | "dark";
export type TimeFormat = "12h" | "24h";

export interface Settings {
  theme: ThemeName;
  timeFormat: TimeFormat;
  privacy: boolean;
  locked: boolean;
  showStats: boolean;
  showAppSwitcher: boolean;
  sound: boolean;
  haptics: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  timeFormat: "24h",
  privacy: false,
  locked: false,
  showStats: true,
  showAppSwitcher: true,
  sound: true,
  haptics: true,
};

export function normalizeSettings(
  raw: Partial<Settings> | null | undefined,
): Settings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_SETTINGS };
  return {
    theme:
      raw.theme === "light" || raw.theme === "dark" || raw.theme === "system"
        ? raw.theme
        : DEFAULT_SETTINGS.theme,
    timeFormat:
      raw.timeFormat === "12h" || raw.timeFormat === "24h"
        ? raw.timeFormat
        : DEFAULT_SETTINGS.timeFormat,
    privacy:
      typeof raw.privacy === "boolean" ? raw.privacy : DEFAULT_SETTINGS.privacy,
    locked:
      typeof raw.locked === "boolean" ? raw.locked : DEFAULT_SETTINGS.locked,
    showStats:
      typeof raw.showStats === "boolean"
        ? raw.showStats
        : DEFAULT_SETTINGS.showStats,
    showAppSwitcher:
      typeof raw.showAppSwitcher === "boolean"
        ? raw.showAppSwitcher
        : DEFAULT_SETTINGS.showAppSwitcher,
    sound: typeof raw.sound === "boolean" ? raw.sound : DEFAULT_SETTINGS.sound,
    haptics:
      typeof raw.haptics === "boolean" ? raw.haptics : DEFAULT_SETTINGS.haptics,
  };
}
