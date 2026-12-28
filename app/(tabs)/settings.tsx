import React, { useEffect } from 'react';
import { View, ScrollView } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Segmented } from '@/components/ui/Segmented';
import { SettingsSection, SettingsGroupHeader } from '@/components/settings/SettingsParts';
import { useTranslation } from 'react-i18next';
import { DetectionSettings } from '@/components/settings/DetectionSettings';
import { AccountSection, SyncProfileSections } from '@/components/settings/AccountSettings';
import { InfoSection } from '@/components/settings/InfoSection';
import { SmartSection } from '@/components/settings/NotificationSettings';
import { NotificationSections } from '@/components/settings/NotificationSections';
import { createSettingsStyles } from '@/components/settings/settingsStyles';

export default function SettingsTab() {
  const { colors, theme, setTheme } = useTheme();
  const {
    notificationsEnabled,
    setNotificationsEnabled: setNotificationsEnabledContext,
    language,
    setLanguage,
  } = useSettings();
  const { t } = useTranslation();

  // 알림 설정 초기화 및 권한 확인
  useEffect(() => {
    const loadNotificationSettings = async () => {
      try {
        if (notificationsEnabled) {
          const hasPermission = await notificationService.requestPermissions();
          if (!hasPermission) {
            await setNotificationsEnabledContext(false);
          }
        }
      } catch (error) {
        console.error('Error loading notification settings:', error);
      }
    };

    loadNotificationSettings();
  }, [notificationsEnabled, setNotificationsEnabledContext]);

  const styles = createSettingsStyles(colors);
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('settings.title')} />

      <ScrollView
        style={{ flex: 1 }}
        // The nickname field lives inside: keep taps on Save working and lift the field above the iOS keyboard.
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.list}
        contentInsetAdjustmentBehavior="automatic"
      >
        <SettingsGroupHeader title={t('settings.groups.account')} />
        <SyncProfileSections styles={styles} />

        <SettingsGroupHeader title={t('settings.groups.notifications')} />
        <NotificationSections styles={styles} />
        <SmartSection styles={styles} />

        <SettingsGroupHeader title={t('settings.groups.records')} />
        <DetectionSettings styles={styles} />

        <SettingsGroupHeader title={t('settings.groups.display')} />
        <SettingsSection title={t('settings.theme')}>
          <Segmented
            value={theme}
            options={[{ value: 'light', label: t('settings.light') }, { value: 'dark', label: t('settings.dark') }]}
            onChange={setTheme}
            accessibilityLabel={t('settings.theme')}
          />
        </SettingsSection>
        <SettingsSection title={t('settings.language')}>
          <Segmented
            value={language}
            options={[{ value: 'ko', label: '한국어' }, { value: 'en', label: 'English' }]}
            onChange={setLanguage}
            accessibilityLabel={t('settings.language')}
          />
        </SettingsSection>

        <SettingsGroupHeader title={t('settings.groups.manage')} />
        <AccountSection styles={styles} />

        <InfoSection />
      </ScrollView>
    </View>
  );
}
