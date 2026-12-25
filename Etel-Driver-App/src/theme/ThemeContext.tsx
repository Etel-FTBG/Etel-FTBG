import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { DARK, LIGHT, Palette, startMode, ThemeMode } from './palette';

// Light / dark for the ETEL shell (hub and the bar above each web app). The web apps follow it too (see hub/webBridge).
export type { Palette, ThemeMode };

const KEY = 'etel_shell_theme';

interface ThemeValue {
  p: Palette;
  mode: ThemeMode;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(startMode(null));

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((v) => setMode(startMode(v)))
      .catch(() => {});
  }, []);

  const toggle = useCallback(() => {
    setMode((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      SecureStore.setItemAsync(KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(() => ({ p: mode === 'dark' ? DARK : LIGHT, mode, toggle }), [mode, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
