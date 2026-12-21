import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Platform } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Bell, Palette, Plus, Moon, Sun, Map as MapIcon } from 'lucide-react-native';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { SettingsSection, BackgroundToggle } from '@/components/settings/SettingsParts';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { router } from 'expo-router';
import { DetectionSettings } from '@/components/settings/DetectionSettings';
import { SmartGoalSections } from '@/components/settings/NotificationSettings';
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
  const { user, updateNickname, deleteAccount, signOut } = useAuth();

  const handleSignOut = () => {
    const doSignOut = async () => {
      try {
        await signOut();
        router.replace({ pathname: '/auth/login' } as any);
      } catch (e: any) {
        const message = e?.message ?? String(e);
        if (Platform.OS === 'web') window.alert(`${t('common.error')}: ${message}`);
        else Alert.alert(t('common.error'), message);
      }
    };
    // Alert is a no-op on react-native-web, so web uses the browser dialogs.
    if (Platform.OS === 'web') {
      if (window.confirm(t('settings.signOutConfirm'))) doSignOut();
      return;
    }
    Alert.alert(t('dashboard.signOut'), t('settings.signOutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('dashboard.signOut'), onPress: doSignOut },
    ]);
  };
  const { getActiveGoals, syncError, retrySync, legacyDataAvailable, importLegacyData } = useData();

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
        contentContainerStyle={{
          paddingBottom: 100, // Proper padding for tab bar
        }}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        {(syncError || legacyDataAvailable) && (
          <SettingsSection title={t('sync.title')} icon={<Bell size={20} color={colors.primary} />}>
            {syncError && (
              <View style={styles.settingCard}>
                <Text accessibilityRole="alert" style={styles.settingDescription}>{t('sync.problem')} {syncError}</Text>
                <TouchableOpacity style={[styles.themeButton, { backgroundColor: colors.primary }]} onPress={() => { void retrySync(); }}>
                  <Text style={styles.themeButtonText}>{t('sync.retry')}</Text>
                </TouchableOpacity>
              </View>
            )}
            {legacyDataAvailable && user && (
              <View style={styles.settingCard}>
                <Text style={styles.settingDescription}>{t('sync.legacy')}</Text>
                <TouchableOpacity style={[styles.themeButton, { backgroundColor: colors.primary }]} onPress={() => {
                  Alert.alert(t('sync.import'), t('sync.importConfirm'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('sync.import'), onPress: async () => {
                      try { await importLegacyData(); Alert.alert(t('sync.imported')); }
                      catch (error) { Alert.alert(t('common.error'), String(error)); }
                    } },
                  ]);
                }}>
                  <Text style={styles.themeButtonText}>{t('sync.import')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </SettingsSection>
        )}
        <SettingsSection
          title={t('settings.profile')}
          icon={<Palette size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.nickname')}</Text>
                <Text style={styles.settingDescription}>{t('settings.nicknameDesc')}</Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: colors.primary }]}
                onPress={() => {
                  Alert.prompt(
                    t('settings.nicknamePromptTitle'),
                    '',
                    [
                      { text: t('common.cancel'), style: 'cancel' },
                      {
                        text: t('common.save'),
                        onPress: async (value?: string) => {
                          if (typeof value === 'string') {
                            const { error } = await updateNickname(value.trim());
                            if (error) {
                              Alert.alert(t('common.error'), error);
                            }
                          }
                        },
                      },
                    ],
                    'plain-text',
                    user?.nickname || ''
                  );
                }}
              >
                <Text style={styles.themeButtonText}>{user?.nickname || '-'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SettingsSection>

        <DetectionSettings styles={styles} />

        <SmartGoalSections styles={styles} />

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
        <SettingsSection
          title={t('settings.account')}
          icon={<Palette size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('dashboard.signOut')}</Text>
                <Text style={styles.settingDescription}>{t('settings.signOutDesc')}</Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border, minHeight: 44 }]}
                onPress={handleSignOut}
                accessibilityRole="button"
                accessibilityLabel={t('dashboard.signOut')}
              >
                <Text style={[styles.themeButtonText, { color: colors.text }]}>{t('dashboard.signOut')}</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.deleteAccount')}</Text>
                <Text style={styles.settingDescription}>{t('settings.deleteAccountDesc')}</Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: colors.error }]}
                onPress={() => {
                  const activeCount = getActiveGoals().length;
                  const message = activeCount > 0
                    ? t('settings.deleteWarnBodyActive', { count: activeCount })
                    : t('settings.deleteWarnBody');
                  Alert.alert(
                    t('settings.deleteWarnTitle'),
                    message,
                    [
                      { text: t('settings.deleteConfirmNo'), style: 'cancel' },
                      {
                        text: t('settings.deleteConfirmYes'),
                        style: 'destructive',
                        onPress: async () => {
                          const res = await deleteAccount();
                          if (res.error) {
                            Alert.alert(t('common.error'), res.error);
                          } else {
                            Alert.alert(t('settings.deleted'));
                          }
                        },
                      },
                    ]
                  );
                }}
              >
                <Text style={[styles.themeButtonText, { color: colors.onStatus }]}>{t('settings.deleteAccount')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SettingsSection>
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
          icon={<Palette size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={{ marginBottom: 12 }}>
              <View style={[styles.languagePromptBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <Text style={[styles.settingDescription, { textAlign: 'center' }]} numberOfLines={2} ellipsizeMode="tail">
                  {t('settings.languageDesc')}
                </Text>
              </View>
            </View>
            <View>
              <TouchableOpacity
                style={[
                  styles.languageOptionButton,
                  {
                    backgroundColor: language === 'ko' ? colors.primary : colors.surface,
                    borderColor: language === 'ko' ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => setLanguage('ko')}
              >
                <Text style={[styles.languageOptionText, { color: language === 'ko' ? colors.onPrimary : colors.text }]} numberOfLines={1} ellipsizeMode="tail">{t('settings.korean')}</Text>
                {language === 'ko' && (
                  <Text style={{ color: colors.onPrimary, fontWeight: '700' }}>✓</Text>
                )}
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
              >
                <Text style={[styles.languageOptionText, { color: language === 'en' ? colors.onPrimary : colors.text }]} numberOfLines={1} ellipsizeMode="tail">{t('settings.english')}</Text>
                {language === 'en' && (
                  <Text style={{ color: colors.onPrimary, fontWeight: '700' }}>✓</Text>
                )}
              </TouchableOpacity>
              <Text style={[styles.settingDescription, { marginTop: 10, textAlign: 'center', color: colors.textSecondary }]}>
                {t('settings.languageCurrent')}: {language === 'ko' ? t('settings.korean') : t('settings.english')}
              </Text>
            </View>
          </View>
        </SettingsSection>

        <NotificationSections styles={styles} />

        <SettingsSection
          title={t('settings.cost.title')}
          icon={<Plus size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.cost.packCost')}</Text>
                <Text style={styles.settingDescription}>
                  {t('settings.cost.packCostDesc')}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: colors.primary }]}
                onPress={() => {
                  Alert.prompt(
                    t('settings.cost.packCostPromptTitle'),
                    t('settings.cost.packCostPromptBody'),
                    [
                      { text: t('common.cancel'), style: 'cancel' },
                      {
                        text: t('common.save'),
                        onPress: (value?: string) => {
                          if (value && value.trim()) {
                            // TODO: Save pack cost to settings
                            console.log('Pack cost:', value);
                          }
                        }
                      }
                    ],
                    'plain-text',
                    '₩4,500'
                  );
                }}
              >
                <Text style={styles.themeButtonText}>₩4,500</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.settingRow, { marginTop: 16 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.cost.cigsPerPack')}</Text>
                <Text style={styles.settingDescription}>
                  {t('settings.cost.cigsPerPackDesc')}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: colors.primary }]}
                onPress={() => {
                  Alert.alert(
                    t('settings.cost.cigsPerPackPromptTitle'),
                    t('settings.cost.cigsPerPackPromptBody'),
                    [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: '20', onPress: () => console.log('20 cigarettes') },
                      { text: '25', onPress: () => console.log('25 cigarettes') },
                      { text: '30', onPress: () => console.log('30 cigarettes') }
                    ]
                  );
                }}
              >
                <Text style={styles.themeButtonText}>20</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SettingsSection>

      </ScrollView>
    </View>
  );
}
