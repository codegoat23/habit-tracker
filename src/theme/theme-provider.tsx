import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, Platform } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { getSetting, onDatabaseMutation, setSetting } from '@/db/habits';
import { useColorScheme } from '@/hooks/use-color-scheme';
import {
  DEFAULT_APPEARANCE_MODE,
  getThemePalette,
  isAppearanceMode,
  type AppThemePalette,
  type AppearanceMode,
  type ResolvedTheme,
} from '@/theme/colors';

export type AppThemeContextValue = {
  mode: AppearanceMode;
  resolvedTheme: ResolvedTheme;
  isDark: boolean;
  palette: AppThemePalette;
  themeLoaded: boolean;
  setAppearanceMode: (nextMode: AppearanceMode) => Promise<void>;
};

const AppThemeContext = createContext<AppThemeContextValue | null>(null);

function syncNativeColorScheme(mode: AppearanceMode) {
  if (Platform.OS === 'web') return;
  if (typeof Appearance.setColorScheme === 'function') {
    try {
      Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);
    } catch {
      // Ignore platforms where runtime color-scheme override is unavailable.
    }
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const osColorScheme = useColorScheme();
  const [mode, setMode] = useState<AppearanceMode>(DEFAULT_APPEARANCE_MODE);
  const [themeLoaded, setThemeLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    const refreshStoredAppearance = () => {
      void getSetting('appearance', DEFAULT_APPEARANCE_MODE)
        .then((stored) => {
          if (!active) return;
          const normalized: AppearanceMode = isAppearanceMode(stored)
            ? stored
            : DEFAULT_APPEARANCE_MODE;
          setMode((prev) => (prev === normalized ? prev : normalized));
        })
        .catch(() => {
          // Keep current mode if SQLite read fails transiently.
        })
        .finally(() => {
          if (active) setThemeLoaded(true);
        });
    };

    refreshStoredAppearance();
    const unsubscribe = onDatabaseMutation(refreshStoredAppearance);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const resolvedTheme: ResolvedTheme =
    mode === 'system' ? (osColorScheme === 'dark' ? 'dark' : 'light') : mode;
  const isDark = resolvedTheme === 'dark';
  const palette = getThemePalette(resolvedTheme);

  useEffect(() => {
    if (!themeLoaded) return;
    syncNativeColorScheme(mode);
  }, [mode, themeLoaded]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(palette.bg).catch(() => {});
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.colorScheme = resolvedTheme;
    }
  }, [palette.bg, resolvedTheme]);

  const setAppearanceMode = useCallback(async (nextMode: AppearanceMode) => {
    setMode(nextMode);
    syncNativeColorScheme(nextMode);
    try {
      await setSetting('appearance', nextMode);
    } catch {
      // UI state already reflects selection; ignore transient storage errors.
    }
  }, []);

  const value = useMemo<AppThemeContextValue>(
    () => ({
      mode,
      resolvedTheme,
      isDark,
      palette,
      themeLoaded,
      setAppearanceMode,
    }),
    [mode, resolvedTheme, isDark, palette, themeLoaded, setAppearanceMode],
  );

  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}

export function useOptionalAppTheme(): AppThemeContextValue | null {
  return useContext(AppThemeContext);
}

export function useAppTheme(): AppThemeContextValue {
  const ctx = useContext(AppThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used inside a ThemeProvider');
  }
  return ctx;
}
