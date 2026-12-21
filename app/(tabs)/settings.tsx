import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Switch, Platform } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Bell, BellOff, Palette, Plus, Minus, Moon, Sun, Target as TargetIcon, Map as MapIcon } from 'lucide-react-native';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { SettingsSection, BackgroundToggle } from '@/components/settings/SettingsParts';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { router } from 'expo-router';
import { DetectionSettings } from '@/components/settings/DetectionSettings';
import { createSettingsStyles } from '@/components/settings/settingsStyles';

export default function SettingsTab() {
  const { colors, theme, setTheme } = useTheme();
  const {
    remindersPerDay,
    setRemindersPerDay,
    notificationsEnabled,
    setNotificationsEnabled: setNotificationsEnabledContext,
    notificationTime,
    setNotificationTime: setNotificationTimeContext,
    language,
    setLanguage,
    smartNotificationsEnabled,
    setSmartNotificationsEnabled,
    dailyGoalTarget,
    setDailyGoalTarget,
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
  const { getActiveGoals, entries, syncError, retrySync, legacyDataAvailable, importLegacyData } = useData();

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

  // 스마트 알림: 최근 데이터에서 상위 피크 시간대(최대 3개)를 계산해 예약
  const computePeakHours = () => {
    const counts = Array(24).fill(0);
    try {
      const since = new Date();
      since.setDate(since.getDate() - 30);
      entries.forEach(e => {
        const d = new Date(e.date);
        if (d >= since) {
          counts[d.getHours()] += e.count;
        }
      });
    } catch {}
    const ranked = counts
      .map((v, i) => ({ h: i, v }))
      .sort((a, b) => b.v - a.v)
      .filter(x => x.v > 0)
      .slice(0, 3);
    if (ranked.length === 0) {
      // fallback: 아침/점심/저녁
      return ['09:00', '12:00', '18:00'];
    }
    return ranked.map(x => `${String(x.h).padStart(2, '0')}:00`);
  };

  const toggleSmartNotifications = async (value: boolean) => {
    try {
      await setSmartNotificationsEnabled(value);
      if (value) {
        const hasPermission = await notificationService.requestPermissions();
        if (!hasPermission) {
          await setSmartNotificationsEnabled(false);
          Alert.alert(t('settings.smart.permissionTitle'), t('settings.smart.permissionBody'));
          return;
        }
        const times = computePeakHours();
        await notificationService.scheduleSmartReminders(times);
        Alert.alert(t('settings.smart.enabledTitle'), t('settings.smart.enabledBody', { times: times.join(', ') }));
      } else {
        await notificationService.cancelAllNotifications();
      }
    } catch (e) {
      console.error('Smart notifications toggle error:', e);
    }
  };

  // 알림 온/오프 스위치 핸들러
  const toggleNotifications = async (value: boolean) => {
    try {
      if (value) {
        const hasPermission = await notificationService.requestPermissions();
        await setNotificationsEnabledContext(hasPermission);

        if (hasPermission) {
          // Schedule notifications with current settings
          await notificationService.scheduleMotivationalReminders({
            enabled: true,
            reminderTime: notificationTime,
            remindersPerDay: remindersPerDay,
          });

          Alert.alert(
            t('settings.local.enabledTitle'),
            t('settings.local.enabledBody', { count: remindersPerDay, time: notificationTime }),
            [{ text: t('common.save') }]
          );
        } else {
          Alert.alert(
            t('settings.local.permissionTitle'),
            t('settings.local.permissionBody'),
            [{ text: t('common.save') }]
          );
        }
      } else {
        await setNotificationsEnabledContext(false);
        await notificationService.cancelAllNotifications();
      }
    } catch (error) {
      console.error('Error toggling notifications:', error);
      await setNotificationsEnabledContext(false);
    }
  };

  // 리마인더 횟수 조정 핸들러
  const adjustReminders = async (increment: boolean) => {
    const newValue = increment
      ? Math.min(remindersPerDay + 1, 10)
      : Math.max(remindersPerDay - 1, 0);
    setRemindersPerDay(newValue);

    // Update notifications if they're enabled
    if (notificationsEnabled) {
      try {
        await notificationService.scheduleMotivationalReminders({
          enabled: true,
          reminderTime: notificationTime,
          remindersPerDay: newValue,
        });
      } catch (error) {
        console.error('Error updating notification schedule:', error);
      }
    }
  };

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

        {/* Smart Notifications */}
        <SettingsSection
          title={t('settings.smart.title')}
          icon={<Bell size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.smart.enable')}</Text>
                <Text style={styles.settingDescription}>
                  {t('settings.smart.desc')}
                </Text>
              </View>
              <Switch
                value={smartNotificationsEnabled}
                onValueChange={toggleSmartNotifications}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            <TouchableOpacity
              style={[styles.notificationTypeButton, { borderColor: colors.border, backgroundColor: colors.background, marginTop: 12 }]}
              onPress={async () => {
                const times = computePeakHours();
                await notificationService.scheduleSmartReminders(times);
                Alert.alert(t('settings.smart.optimizedTitle'), t('settings.smart.optimizedBody', { times: times.join(', ') }));
              }}
            >
              <Text style={[styles.notificationTypeText, { color: colors.text }]}>
                {t('settings.smart.optimizeNow')}
              </Text>
            </TouchableOpacity>
          </View>
        </SettingsSection>

        {/* Daily Goal */}
        <SettingsSection
          title={t('settings.dailyGoal.title')}
          icon={<TargetIcon size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.dailyGoal.label')}</Text>
                <Text style={styles.settingDescription}>
                  {t('settings.dailyGoal.desc')}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: colors.primary }]}
                onPress={() => {
                  if (Platform.OS === 'ios') {
                    Alert.prompt(
                      t('settings.dailyGoal.promptTitle'),
                      t('settings.dailyGoal.promptBody'),
                      [
                        { text: t('common.cancel'), style: 'cancel' },
                        {
                          text: t('common.save'),
                          onPress: async (value?: string) => {
                            const n = value ? parseInt(value, 10) : NaN;
                            if (!Number.isNaN(n) && n >= 0 && n <= 20) {
                              await setDailyGoalTarget(n);
                            } else {
                              Alert.alert(t('common.error'), t('settings.dailyGoal.invalid'));
                            }
                          }
                        }
                      ],
                      'plain-text',
                      String(dailyGoalTarget || 0)
                    );
                  } else {
                    Alert.alert(
                      t('settings.dailyGoal.promptTitle'),
                      t('settings.dailyGoal.promptBody'),
                      [
                        { text: '0', onPress: async () => setDailyGoalTarget(0) },
                        { text: '5', onPress: async () => setDailyGoalTarget(5) },
                        { text: '10', onPress: async () => setDailyGoalTarget(10) },
                        { text: '15', onPress: async () => setDailyGoalTarget(15) },
                        { text: '20', onPress: async () => setDailyGoalTarget(20) },
                        { text: t('common.cancel'), style: 'cancel' },
                      ]
                    );
                  }
                }}
              >
                <Text style={styles.themeButtonText}>{dailyGoalTarget || 0}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SettingsSection>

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

        <SettingsSection
          title={t('settings.notifications')}
          icon={notificationsEnabled ?
            <Bell size={20} color={colors.primary} /> :
            <BellOff size={20} color={colors.textSecondary} />
          }
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.enableLocal')}</Text>
                <Text style={styles.settingDescription}>
                  {notificationsEnabled ? t('settings.enableLocalDescOn') : t('settings.enableLocalDescOff')}
                </Text>
              </View>
              <Switch
                value={notificationsEnabled}
                onValueChange={toggleNotifications}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {notificationsEnabled && (
              <>
                <View style={{ marginTop: 16 }}>
                  <Text style={[styles.settingLabel, { marginBottom: 8 }]}>{t('settings.dailyReminderTime')}</Text>
                  <TouchableOpacity
                    style={[styles.timePickerButton, { borderColor: colors.border }]}
                    onPress={async () => {
                      Alert.alert(
                        t('settings.reminderSet.title'),
                        t('settings.reminderSet.body'),
                        [
                          { text: t('common.cancel'), style: 'cancel' },
                          {
                            text: '07:00',
                            onPress: async () => {
                              await setNotificationTimeContext('07:00');
                              if (notificationsEnabled) {
                                await notificationService.scheduleMotivationalReminders({
                                  enabled: true,
                                  reminderTime: '07:00',
                                  remindersPerDay: remindersPerDay,
                                });
                              }
                            }
                          },
                          {
                            text: '09:00',
                            onPress: async () => {
                              await setNotificationTimeContext('09:00');
                              if (notificationsEnabled) {
                                await notificationService.scheduleMotivationalReminders({
                                  enabled: true,
                                  reminderTime: '09:00',
                                  remindersPerDay: remindersPerDay,
                                });
                              }
                            }
                          },
                          {
                            text: '12:00',
                            onPress: async () => {
                              await setNotificationTimeContext('12:00');
                              if (notificationsEnabled) {
                                await notificationService.scheduleMotivationalReminders({
                                  enabled: true,
                                  reminderTime: '12:00',
                                  remindersPerDay: remindersPerDay,
                                });
                              }
                            }
                          },
                          {
                            text: '18:00',
                            onPress: async () => {
                              await setNotificationTimeContext('18:00');
                              if (notificationsEnabled) {
                                await notificationService.scheduleMotivationalReminders({
                                  enabled: true,
                                  reminderTime: '18:00',
                                  remindersPerDay: remindersPerDay,
                                });
                              }
                            }
                          },
                          {
                            text: '21:00',
                            onPress: async () => {
                              await setNotificationTimeContext('21:00');
                              if (notificationsEnabled) {
                                await notificationService.scheduleMotivationalReminders({
                                  enabled: true,
                                  reminderTime: '21:00',
                                  remindersPerDay: remindersPerDay,
                                });
                              }
                            }
                          }
                        ]
                      );
                    }}
                  >
                    <Text style={{ fontSize: 16, color: colors.text }}>{notificationTime}</Text>
                  </TouchableOpacity>
                  <Text style={[styles.settingDescription, { marginTop: 8 }]}>
                    {t('settings.firstReminderAt')}
                  </Text>
                </View>

                <View style={{ marginTop: 16 }}>
                  <Text style={[styles.settingLabel, { marginBottom: 8 }]}>{t('settings.notificationTypesTitle')}</Text>

                  <TouchableOpacity
                    style={[styles.notificationTypeButton, { borderColor: colors.border, backgroundColor: colors.background }]}
                    onPress={() => {
                      Alert.alert(
                        t('settings.motivation.title'),
                        t('settings.motivation.body'),
                        [
                          { text: t('common.cancel'), style: 'cancel' },
                          {
                            text: t('settings.motivation.gentle'),
                            onPress: () => console.log('Gentle motivation selected')
                          },
                          {
                            text: t('settings.motivation.firm'),
                            onPress: () => console.log('Firm motivation selected')
                          },
                          {
                            text: t('settings.motivation.tough'),
                            onPress: () => console.log('Tough motivation selected')
                          }
                        ]
                      );
                    }}
                  >
                    <Text style={[styles.notificationTypeText, { color: colors.text }]}>{t('settings.motivation.selected')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.notificationTypeButton, { borderColor: colors.border, backgroundColor: colors.background, marginTop: 8 }]}
                    onPress={() => {
                      Alert.alert(
                        t('settings.craving.title'),
                        t('settings.craving.body'),
                        [
                          { text: t('common.cancel'), style: 'cancel' },
                          {
                            text: t('settings.craving.enable'),
                            onPress: () => {
                              Alert.alert(t('settings.craving.enabledTitle'), t('settings.craving.enabledBody'));
                            }
                          }
                        ]
                      );
                    }}
                  >
                    <Text style={[styles.notificationTypeText, { color: colors.text }]}>{t('settings.craving.selected')}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.notificationTypeButton, { borderColor: colors.border, backgroundColor: colors.background, marginTop: 8 }]}
                    onPress={() => {
                      Alert.alert(
                        t('settings.progress.title'),
                        t('settings.progress.body'),
                        [
                          { text: t('common.cancel'), style: 'cancel' },
                          {
                            text: t('settings.progress.enable'),
                            onPress: () => {
                              Alert.alert(t('settings.progress.enabledTitle'), t('settings.progress.enabledBody'));
                            }
                          }
                        ]
                      );
                    }}
                  >
                    <Text style={[styles.notificationTypeText, { color: colors.text }]}>{t('settings.progress.selected')}</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </SettingsSection>

        <SettingsSection
          title={t('settings.reminders.title')}
          icon={<Minus size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>
                  {t('settings.reminders.daily')}
                </Text>
                <Text style={styles.settingDescription}>
                  {t('settings.reminders.dailyDesc')}
                </Text>
              </View>
              <View style={styles.reminderControls}>
                <TouchableOpacity style={styles.reminderButton} onPress={() => adjustReminders(false)}>
                  <Minus size={16} color={colors.onPrimary} />
                </TouchableOpacity>
                <Text style={styles.reminderCount}>{remindersPerDay}</Text>
                <TouchableOpacity style={styles.reminderButton} onPress={() => adjustReminders(true)}>
                  <Plus size={16} color={colors.onPrimary} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.settingRow, { marginTop: 16 }]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>
                  {t('settings.reminders.weekend')}
                </Text>
                <Text style={styles.settingDescription}>
                  {t('settings.reminders.weekendDesc')}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: colors.primary, minWidth: 80 }]}
                onPress={() => {
                  Alert.alert(
                    t('settings.reminders.weekendDialog.title'),
                    t('settings.reminders.weekendDialog.message'),
                    [
                      { text: t('common.cancel'), style: 'cancel' },
                      {
                        text: t('settings.reminders.weekendDialog.same'),
                        onPress: () => console.log('Weekend same as weekdays')
                      },
                      {
                        text: t('settings.reminders.weekendDialog.fewer'),
                        onPress: () => console.log('Weekend reduced')
                      },
                      {
                        text: t('settings.reminders.weekendDialog.none'),
                        onPress: () => console.log('Weekend disabled')
                      }
                    ]
                  );
                }}
              >
                <Text style={styles.themeButtonText}>
                  {t('settings.enabled')}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </SettingsSection>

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
