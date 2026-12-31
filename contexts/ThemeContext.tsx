import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { resolveTheme, type ThemeMode } from '@/lib/themePrefs';

interface ThemeColors {
  background: string;
  surface: string;
  primary: string;
  text: string;
  textSecondary: string;
  border: string;
  // Edge of anything to press or type in, and switches that are off; at least 3:1 on a card.
  control: string;
  // Hints in empty fields and days outside the month; must not look like entered text.
  placeholder: string;
  // Chart bars that are not today or this month; at least 3:1 on a card.
  bar: string;
  success: string;
  warning: string;
  error: string;
  tabBarBackground: string;
  tabBarActive: string;
  tabBarInactive: string;
  // Text/icons drawn on primary or status fills; values keep WCAG AA (4.5:1).
  onPrimary: string;
  onStatus: string;
  // Focus outline; at least 3:1 against the background.
  focusRing: string;
}

const lightTheme: ThemeColors = {
  background: '#F3F3F4',
  surface: '#FFFFFF',
  primary: '#2563EB',
  text: '#1B1B1D',
  textSecondary: '#55565B',
  border: '#E4E4E7',
  control: '#74747A',
  placeholder: '#6B6B71',
  bar: '#8A8A91',
  success: '#047857',
  warning: '#A34708',
  error: '#B3261E',
  tabBarBackground: '#FFFFFF',
  tabBarActive: '#2563EB',
  tabBarInactive: '#55565B',
  onPrimary: '#FFFFFF',
  onStatus: '#FFFFFF',
  focusRing: '#2563EB',
};

const darkTheme: ThemeColors = {
  background: '#111113',
  surface: '#1C1C1F',
  primary: '#60A5FA',
  text: '#F2F2F3',
  textSecondary: '#C4C4CA',
  border: '#333337',
  control: '#85858D',
  placeholder: '#9C9CA3',
  bar: '#74747C',
  success: '#34D399',
  warning: '#F2B45A',
  error: '#FF8A80',
  tabBarBackground: '#1C1C1F',
  tabBarActive: '#60A5FA',
  tabBarInactive: '#C4C4CA',
  onPrimary: '#0F172A',
  onStatus: '#111113',
  focusRing: '#60A5FA',
};

interface ThemeContextType {
  theme: ThemeMode;
  colors: ThemeColors;
  setTheme: (theme: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>('light');

  useEffect(() => {
    AsyncStorage.getItem('@theme')
      .then(saved => setThemeState(resolveTheme(saved)))
      .catch(error => console.error('Failed to load theme', error));
  }, []);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    AsyncStorage.setItem('@theme', newTheme);
  };

  return (
    <ThemeContext.Provider value={{ theme, colors: theme === 'dark' ? darkTheme : lightTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};
