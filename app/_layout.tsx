import { DetectionProvider } from '@/contexts/DetectionContext';
import 'react-native-url-polyfill/auto';
import 'intl-pluralrules';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { SettingsProvider } from '@/contexts/SettingsContext';
import { DataProvider } from '@/components/contexts/DataContext';
import '@/i18n';
import * as Notifications from 'expo-notifications';
import { supabase } from '@/lib/supabase';
import { stopBackgroundLocation } from '@/components/services/location/BackgroundLocation';
import { LocationStayProvider } from '@/contexts/LocationStayContext';

export default function RootLayout() {
  useFrameworkReady();
  useEffect(() => {
    if (Platform.OS !== 'web') void stopBackgroundLocation();
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      } as any),
    });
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
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="index" />
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="+not-found" />
              </Stack>
              <StatusBar style="auto" />
            </LocationStayProvider>
            </DetectionProvider>
          </DataProvider>
        </SettingsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}