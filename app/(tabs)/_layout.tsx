import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, Platform, useWindowDimensions, View } from 'react-native';
import { useData } from '@/components/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { authGate } from '@/lib/authGate';
import { useTheme } from '@/contexts/ThemeContext';
import { Calendar, Target, ChartBar as BarChart3, Home, MapPin } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { SyncBanner } from '@/components/SyncBanner';
import { useSyncRetry } from '@/components/useSyncRetry';

export default function TabLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { loading, isAuthenticated } = useAuth();
  const gate = authGate({ loading, isAuthenticated });
  useSyncRetry();
  const { ready, syncError } = useData();
  // Five labels share the width, 64 each on the narrowest phones, so they stop growing with the phone's text size at 1.3.
  const labelScale = Math.min(Math.max(useWindowDimensions().fontScale, 1), 1.3);

  // Until this device's records are read, Home would claim zero cigarettes and no goal. A failed read shows its error instead.
  if (gate === 'wait' || (gate !== 'login' && !ready && !syncError)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel={t('common.loading')} />
      </View>
    );
  }
  // Guest records stay in their global keys; they are only hidden, not removed.
  if (gate === 'login') return <Redirect href={{ pathname: '/auth/login' } as any} />;

  return (
    // One top inset for the banner and every screen header below it.
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.background }}>
    <SyncBanner kind="device" />
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.tabBarBackground,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          // Icon (28) and label (18) need 46 inside the item; less than that hides the label.
          height: 48 + 18 * labelScale + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 4,
          elevation: 0,
        },
        tabBarItemStyle: {
          // On the web this padding is outside the link and would shrink the tap area.
          paddingVertical: Platform.OS === 'web' ? 0 : 4,
        },
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.tabBarActive,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: {
          fontSize: 13 * labelScale,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ size, color, focused }: { size: number; color: string; focused: boolean }) => (
            <Home size={size} color={color} strokeWidth={focused ? 2.75 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="log"
        options={{
          title: t('tabs.log'),
          tabBarIcon: ({ size, color, focused }: { size: number; color: string; focused: boolean }) => (
            <Calendar size={size} color={color} strokeWidth={focused ? 2.75 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="goals"
        options={{
          title: t('tabs.goals'),
          tabBarIcon: ({ size, color, focused }: { size: number; color: string; focused: boolean }) => (
            <Target size={size} color={color} strokeWidth={focused ? 2.75 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: t('tabs.history'),
          tabBarIcon: ({ size, color, focused }: { size: number; color: string; focused: boolean }) => (
            <BarChart3 size={size} color={color} strokeWidth={focused ? 2.75 : 2} />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: t('tabs.map'),
          tabBarIcon: ({ size, color, focused }: { size: number; color: string; focused: boolean }) => (
            <MapPin size={size} color={color} strokeWidth={focused ? 2.75 : 2} />
          ),
        }}
      />
      {/* Opened with the gear on Home. */}
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), href: null }} />
    </Tabs>
    </View>
  );
}
