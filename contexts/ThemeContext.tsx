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
  background: '#FFFFFF',
  surface: '#F8FAFC',
  primary: '#2563EB',
  text: '#1E293B',
  textSecondary: '#64748B',
  border: '#E2E8F0',
  success: '#047857',
  warning: '#B45309',
  error: '#DC2626',
  tabBarBackground: '#FFFFFF',
  tabBarActive: '#2563EB',
  tabBarInactive: '#64748B',
  onPrimary: '#FFFFFF',
  onStatus: '#FFFFFF',
  focusRing: '#2563EB',
};

const darkTheme: ThemeColors = {
  background: '#0F172A',
  surface: '#1E293B',
  primary: '#60A5FA',
  text: '#F1F5F9',
  textSecondary: '#94A3B8',
  border: '#334155',
  success: '#34D399',
  warning: '#FBBF24',
  error: '#F87171',
  tabBarBackground: '#1E293B',
  tabBarActive: '#60A5FA',
  tabBarInactive: '#94A3B8',
  onPrimary: '#0F172A',
  onStatus: '#0F172A',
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
