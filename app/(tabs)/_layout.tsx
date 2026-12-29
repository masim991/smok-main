import { Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, Platform, useWindowDimensions, View } from 'react-native';
import { useData } from '@/components/contexts/DataContext';
import { useAuth } from '@/contexts/AuthContext';
import { authGate } from '@/lib/authGate';
import { useTheme } from '@/contexts/ThemeContext';
import { Calendar, Target, ChartBar as BarChart3, Settings, Home, MapPin } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { SyncBanner } from '@/components/SyncBanner';
import { useSyncRetry } from '@/components/useSyncRetry';
import { useLegacyReminderMigration } from '@/components/settings/useLegacyReminderMigration';

export default function TabLayout() {
  const { colors, theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { loading, isAuthenticated } = useAuth();
  const gate = authGate({ loading, isAuthenticated });
  useLegacyReminderMigration();
  useSyncRetry();
  const { ready, syncError } = useData();
  // Six labels share the width, so they grow with the phone's text size only a little; "Settings" is cut above 13.8.
  const labelScale = Math.min(Math.max(useWindowDimensions().fontScale, 1), 1.06);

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
    <SyncBanner />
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
          elevation: 10,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
        },
        tabBarItemStyle: {
          // On the web this padding is outside the link and would shrink the tap area.
          paddingVertical: Platform.OS === 'web' ? 0 : 4,
        },
        tabBarActiveBackgroundColor:
          theme === 'dark'
            ? 'rgba(255, 255, 255, 0.05)'
            : 'rgba(0, 0, 0, 0.05)',
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.tabBarActive,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarAllowFontScaling: false,
        tabBarLabelStyle: {
          fontSize: 13 * labelScale,
          marginHorizontal: -5, // with maxWidth: use the tab button's padding too, or "Settings" is cut
          maxWidth: 60,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: t('tabs.home'),
          tabBarIcon: ({ size, color }: { size: number; color: string }) => (
            <Home size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="log"
        options={{
          title: t('tabs.log'),
          tabBarIcon: ({ size, color }: { size: number; color: string }) => (
            <Calendar size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="goals"
        options={{
          title: t('tabs.goals'),
          tabBarIcon: ({ size, color }: { size: number; color: string }) => (
            <Target size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: t('tabs.history'),
          tabBarIcon: ({ size, color }: { size: number; color: string }) => (
            <BarChart3 size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="map"
        options={{
          title: t('tabs.map'),
          tabBarIcon: ({ size, color }: { size: number; color: string }) => (
            <MapPin size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: ({ focused, size, color }: { focused: boolean; size: number; color: string }) => (
            <Settings size={size} color={color} />
          ),
        }}
      />
    </Tabs>
    </View>
  );
}
