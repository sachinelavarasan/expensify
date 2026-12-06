import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { ColorSchemeName, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SystemUI from 'expo-system-ui';
import { LightColors, DarkColors, ThemeColors } from '../utils/Colors';
import { readableOn } from '../utils/readableColor';

type Theme = 'light' | 'dark';
/** What the user picked; 'system' follows the phone's light/dark setting. */
export type ThemePreference = Theme | 'system';

interface ThemeContextType {
  /** The theme actually in use (a 'system' preference resolved). */
  theme: Theme;
  preference: ThemePreference;
  setThemePreference: (preference: ThemePreference) => void;
  toggleTheme: () => void;
  colorScheme: ColorSchemeName;
  colors: ThemeColors;
  /**
   * Colour to DRAW a category's icon with: the stored colour (or the
   * fallback), lifted for contrast in dark mode only. Light mode returns it
   * unchanged. Never save the result - it's display-only.
   */
  categoryColor: (raw?: string | null) => string;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const THEME_STORAGE_KEY = 'APP_THEME';
const STORAGE_KEY = THEME_STORAGE_KEY;

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  // No saved choice keeps the app's long-standing default: light.
  const [preference, setPreference] = useState<ThemePreference>('light');
  const systemScheme = useColorScheme();

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((stored) => {
      if (stored === 'dark' || stored === 'light' || stored === 'system') setPreference(stored);
    });
  }, []);

  const theme: Theme =
    preference === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : preference;
  const themeColors = theme === 'dark' ? DarkColors : LightColors;

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(themeColors.bottomBarBackground);
  }, [themeColors]);

  const setThemePreference = (next: ThemePreference) => {
    setPreference(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch((error) => {
      console.warn('Error saving theme to AsyncStorage:', error);
    });
  };

  const toggleTheme = () => setThemePreference(theme === 'dark' ? 'light' : 'dark');

  const value = useMemo(
    () => ({
      theme,
      preference,
      setThemePreference,
      toggleTheme,
      colorScheme: theme,
      colors: themeColors,
      categoryColor: (raw?: string | null) => {
        const color = raw || themeColors.categoryFallbackIcon;
        return theme === 'dark' ? readableOn(color, themeColors.cardBg) : color;
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- setters only depend on state listed here
    [theme, preference, themeColors],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export const useThemeContext = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useThemeContext must be used inside ThemeProvider');
  return ctx;
};
