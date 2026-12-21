import React from 'react';
import { View, Text, TouchableOpacity, Alert, Switch } from 'react-native';
import { Bell, BellOff, Plus, Minus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { SettingsSection } from '@/components/settings/SettingsParts';
import type { SettingsStyles } from '@/components/settings/settingsStyles';

// Local notifications and reminders. Moved verbatim from the settings screen with their handlers.
export function NotificationSections({ styles }: { styles: SettingsStyles }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const {
    remindersPerDay,
    setRemindersPerDay,
    notificationsEnabled,
    setNotificationsEnabled: setNotificationsEnabledContext,
    notificationTime,
    setNotificationTime: setNotificationTimeContext,
  } = useSettings();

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

  return (
    <>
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
    </>
  );
}
