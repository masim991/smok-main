import { DetectionProvider } from '@/contexts/DetectionContext';
import 'react-native-url-polyfill/auto';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useTheme } from '@/contexts/ThemeContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { SettingsProvider } from '@/contexts/SettingsContext';
import { DataProvider } from '@/components/contexts/DataContext';
import { useReminderSchedule } from '@/components/settings/useReminderSchedule';
import '@/i18n';
import { KeyboardAvoider } from '@/components/ui/KeyboardAvoider';
import { supabase } from '@/lib/supabase';
import { stopBackgroundLocation } from '@/components/services/location/BackgroundLocation';
import { LocationStayProvider } from '@/contexts/LocationStayContext';

// "auto" follows the phone's theme, not the one chosen in the app.
function ThemedStatusBar() {
  return <StatusBar style={useTheme().theme === 'dark' ? 'light' : 'dark'} />;
}

function Reminders() {
  useReminderSchedule();
  return null;
}

export default function RootLayout() {
  useEffect(() => {
    if (Platform.OS !== 'web') void stopBackgroundLocation();
  }, []);
  // Timers stop in the background, so the session is refreshed when the app is in front (Supabase guide for React Native).
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', state => {
      void (state === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh());
    });
    return () => subscription.remove();
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        <SettingsProvider>
          <DataProvider>
            <DetectionProvider>
            <LocationStayProvider>
              {/* Android draws edge to edge, so the window no longer shrinks for the keyboard. On iOS the scroll views adjust themselves. */}
              <KeyboardAvoider style={{ flex: 1 }} androidOnly>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="+not-found" />
              </Stack>
              </KeyboardAvoider>
              <ThemedStatusBar />
              <Reminders />
            </LocationStayProvider>
            </DetectionProvider>
          </DataProvider>
        </SettingsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}