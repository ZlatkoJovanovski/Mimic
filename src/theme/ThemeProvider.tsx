import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { createContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/stores/settings';

import { createTheme, type ColorScheme, type Theme } from './tokens';

export const ThemeContext = createContext<Theme>(createTheme('light'));

export function ThemeProvider({ children }: { children: ReactNode }) {
  const setting = useSettings((s) => s.colorScheme);
  const palette = useSettings((s) => s.palette);
  const system = useColorScheme();
  const scheme: ColorScheme =
    setting === 'system' ? (system === 'dark' ? 'dark' : 'light') : setting;

  const theme = useMemo(() => createTheme(scheme, palette), [scheme, palette]);

  const navTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.colors.primary,
        background: theme.colors.surface,
        card: theme.colors.surfaceAlt,
        text: theme.colors.text,
        border: theme.colors.border,
        notification: theme.colors.accent,
      },
    };
  }, [scheme, theme]);

  return (
    <ThemeContext.Provider value={theme}>
      <NavigationThemeProvider value={navTheme}>{children}</NavigationThemeProvider>
    </ThemeContext.Provider>
  );
}
