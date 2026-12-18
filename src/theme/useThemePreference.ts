import { useCallback, useEffect, useState } from 'react';
import {
  isThemePreference,
  resolveTheme,
  themeStorageKey,
  type ResolvedTheme,
  type ThemePreference,
} from './themeSchedule';

const themeCheckIntervalMs = 60_000;

function readStoredPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(themeStorageKey);
    if (isThemePreference(stored)) {
      return stored;
    }
  } catch {
    // Private browsing can block storage. Auto still follows the clock.
  }
  return 'auto';
}

function applyResolvedTheme(theme: ResolvedTheme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme === 'night' ? 'dark' : 'light';
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.setAttribute('content', theme === 'night' ? '#171b21' : '#f5f7f6');
  }
}

export function useThemePreference() {
  const [preference, setPreferenceState] = useState<ThemePreference>(readStoredPreference);

  const setPreference = useCallback((nextPreference: ThemePreference) => {
    setPreferenceState(nextPreference);
    try {
      localStorage.setItem(themeStorageKey, nextPreference);
    } catch {
      // The choice still applies for this visit when storage is blocked.
    }
    applyResolvedTheme(resolveTheme(nextPreference, new Date()));
  }, []);

  useEffect(() => {
    function syncThemeWithClock() {
      applyResolvedTheme(resolveTheme(preference, new Date()));
    }

    syncThemeWithClock();
    const timer = window.setInterval(syncThemeWithClock, themeCheckIntervalMs);
    document.addEventListener('visibilitychange', syncThemeWithClock);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', syncThemeWithClock);
    };
  }, [preference]);

  return { preference, setPreference };
}
