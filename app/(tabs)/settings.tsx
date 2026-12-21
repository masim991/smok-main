import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Palette, Moon, Sun, Check, Languages, Map as MapIcon } from 'lucide-react-native';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { SettingsSection, SettingsGroupHeader, BackgroundToggle } from '@/components/settings/SettingsParts';
import { useTranslation } from 'react-i18next';
import { DetectionSettings } from '@/components/settings/DetectionSettings';
import { AccountSection, SyncProfileSections } from '@/components/settings/AccountSettings';
import { DailyGoalSection, SmartSection } from '@/components/settings/NotificationSettings';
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

  // 테마 토글(라이트 ↔ 다크)
  const handleThemeToggle = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  // 현재 테마에 맞는 아이콘 반환
  const getThemeIcon = () => {
    switch (theme) {
      case 'dark':
        return <Moon size={20} color={colors.text} />;
      default:
        return <Sun size={20} color={colors.text} />;
    }
  };

  // 현재 테마 라벨 반환
  const getThemeLabel = () => {
    switch (theme) {
      case 'dark':
        return t('settings.dark');
      default:
        return t('settings.light');
    }
  };

  // 테마별 동기부여 문구 반환 (i18n)
  const getMotivationalMessage = () => {
    switch (theme) {
      case 'dark':
        return t('settings.themeDesc.dark');
      default:
        return t('settings.themeDesc.light');
    }
  };

  const styles = createSettingsStyles(colors);
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <Text style={[styles.title, { color: colors.text }]}>
          {t('settings.title')}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {t('settings.subtitle')}
        </Text>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        // The nickname field lives inside: keep taps on Save working and lift the field above the iOS keyboard.
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          paddingBottom: 100, // Proper padding for tab bar
        }}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <SettingsGroupHeader title={t('settings.groups.account')} />
        <SyncProfileSections styles={styles} />

        <SettingsGroupHeader title={t('settings.groups.records')} />
        <DetectionSettings styles={styles} />
        {/* Background Location Tracking */}
        <SettingsSection
          title={t('settings.background.title')}
          icon={<MapIcon size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.background.enable')}</Text>
                <Text style={styles.settingDescription}>
                  {t('settings.background.desc')}
                </Text>
              </View>
              <BackgroundToggle />
            </View>
          </View>
        </SettingsSection>
        <DailyGoalSection styles={styles} />

        <SettingsGroupHeader title={t('settings.groups.notifications')} />
        <NotificationSections styles={styles} />
        <SmartSection styles={styles} />

        <SettingsGroupHeader title={t('settings.groups.display')} />
        <SettingsSection
          title={t('settings.appearance')}
          icon={<Palette size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View>
                <Text style={styles.settingLabel}>{t('settings.theme')}</Text>
                <Text style={styles.settingDescription}>
                  {getMotivationalMessage()}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: colors.primary }]}
                onPress={handleThemeToggle}
              >
                {getThemeIcon()}
                <Text style={styles.themeButtonText}>{getThemeLabel()}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SettingsSection>

        <SettingsSection
          title={t('settings.language')}
          icon={<Languages size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={{ marginBottom: 12 }}>
              <View style={[styles.languagePromptBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <Text style={[styles.settingDescription, { textAlign: 'center' }]}>
                  {t('settings.languageDesc')}
                </Text>
              </View>
            </View>
            <View accessibilityRole="radiogroup" accessibilityLabel={t('settings.language')}>
              <TouchableOpacity
                style={[
                  styles.languageOptionButton,
                  {
                    backgroundColor: language === 'ko' ? colors.primary : colors.surface,
                    borderColor: language === 'ko' ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setLanguage('ko')}
                accessibilityRole="radio"
                accessibilityState={{ checked: language === 'ko' }}
                aria-checked={language === 'ko'}
              >
                <Text style={[styles.languageOptionText, { color: language === 'ko' ? colors.onPrimary : colors.text }]}>{t('settings.korean')}</Text>
                {language === 'ko' && <Check size={18} color={colors.onPrimary} />}
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.languageOptionButton,
                  {
                    backgroundColor: language === 'en' ? colors.primary : colors.surface,
                    borderColor: language === 'en' ? colors.primary : colors.border,
                    marginTop: 8,
                  },
                ]}
                onPress={() => setLanguage('en')}
                accessibilityRole="radio"
                accessibilityState={{ checked: language === 'en' }}
                aria-checked={language === 'en'}
              >
                <Text style={[styles.languageOptionText, { color: language === 'en' ? colors.onPrimary : colors.text }]}>{t('settings.english')}</Text>
                {language === 'en' && <Check size={18} color={colors.onPrimary} />}
              </TouchableOpacity>
              <Text style={[styles.settingDescription, { marginTop: 10, textAlign: 'center', color: colors.textSecondary }]}>
                {t('settings.languageCurrent')}: {language === 'ko' ? t('settings.korean') : t('settings.english')}
              </Text>
            </View>
          </View>
        </SettingsSection>

        <SettingsGroupHeader title={t('settings.groups.manage')} />
        <AccountSection styles={styles} />
      </ScrollView>
    </View>
  );
}
