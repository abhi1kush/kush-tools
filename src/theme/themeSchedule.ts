export const themeStorageKey = 'kush-tools-theme';

/** Local-time hour when night mode ends and the light theme begins. */
export const sunriseHour = 6;

/** Local-time hour when night mode begins. 18:00 is 6:00 PM. */
export const sunsetHour = 18;

export type ThemePreference = 'auto' | 'light' | 'night';

export type ResolvedTheme = 'light' | 'night';

export function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'auto' || value === 'light' || value === 'night';
}

/**
 * Night runs from 6:00 PM through 5:59 AM local time.
 * 6:00 AM and 5:59 PM are light. 6:00 PM and midnight are night.
 */
export function isNightAt(moment: Date): boolean {
  const hour = moment.getHours();
  return hour >= sunsetHour || hour < sunriseHour;
}

export function resolveTheme(preference: ThemePreference, moment: Date): ResolvedTheme {
  if (preference === 'light' || preference === 'night') {
    return preference;
  }
  return isNightAt(moment) ? 'night' : 'light';
}
