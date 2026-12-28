import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { resolveTheme, type ThemeMode } from '@/lib/themePrefs';

export type { ThemeMode };

export type TrackingGoal = {
  id: string;
  name: string;
  description: string;
  theme: ThemeMode;
  target: number;
  unit: string;
  icon: string;
};

export const TRACKING_GOALS: TrackingGoal[] = [
  {
    id: 'reduce',
    name: 'Reduce Smoking',
    description: 'Gradually reduce cigarette intake',
    theme: 'light',
    target: 5,
    unit: 'cigarettes/day',
    icon: 'trending-down',
  },
  {
    id: 'quit',
    name: 'Quit Smoking',
    description: 'Become completely smoke-free',
    theme: 'dark',
    target: 0,
    unit: 'cigarettes/day',
    icon: 'no-smoking',
  },
  {
    id: 'maintain',
    name: 'Maintain Progress',
    description: 'Keep up your smoke-free streak',
    theme: 'light',
    target: 0,
    unit: 'days',
    icon: 'calendar-check',
  },
  {
    id: 'challenge',
    name: '7-Day Challenge',
    description: 'Go 7 days without smoking',
    theme: 'dark',
    target: 7,
    unit: 'days',
    icon: 'award',
  },
];

interface ThemeColors {
  background: string;
  surface: string;
  primary: string;
  secondary: string;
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
  // Extra highlight (extreme difficulty); text contrast >= 4.5:1 on background and surface.
  accent: string;
}

const lightTheme: ThemeColors = {
  background: '#FFFFFF',
  surface: '#F8FAFC',
  primary: '#2563EB',
  secondary: '#64748B',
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
  accent: '#7C3AED',
};

const darkTheme: ThemeColors = {
  background: '#0F172A',
  surface: '#1E293B',
  primary: '#60A5FA',
  secondary: '#94A3B8',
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
  accent: '#A78BFA',
};

interface ThemeContextType {
  theme: ThemeMode;
  colors: ThemeColors;
  trackingGoal: TrackingGoal | null;
  setTheme: (theme: ThemeMode) => void;
  setTrackingGoal: (goalId: string) => void;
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
  const [trackingGoal, setTrackingGoalState] = useState<TrackingGoal | null>(null);

  useEffect(() => {
    const loadThemeAndGoal = async () => {
      try {
        const [savedTheme, savedGoal] = await Promise.all([
          AsyncStorage.getItem('@theme'),
          AsyncStorage.getItem('@trackingGoal')
        ]);

        setThemeState(resolveTheme(savedTheme));

        if (savedGoal) {
          const parsedGoal = JSON.parse(savedGoal);
          setTrackingGoalState({ ...parsedGoal, theme: resolveTheme(parsedGoal?.theme) });
        } else {
          // Set default goal if none is selected
          setTrackingGoalState(TRACKING_GOALS[0]);
        }
      } catch (error) {
        console.error('Failed to load theme or goal', error);
      }
    };

    loadThemeAndGoal();
  }, []);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    AsyncStorage.setItem('@theme', newTheme);
  };

  const setTrackingGoal = (goalId: string) => {
    const goal = TRACKING_GOALS.find(g => g.id === goalId) || null;
    setTrackingGoalState(goal);
    if (goal) {
      setTheme(goal.theme);
      AsyncStorage.setItem('@trackingGoal', JSON.stringify(goal));
    }
  };

  const currentColors = theme === 'dark' ? darkTheme : lightTheme;

  const value = {
    theme,
    colors: currentColors,
    trackingGoal,
    setTheme,
    setTrackingGoal,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};