import React from 'react';
import { View, Text, TouchableOpacity, Alert, Switch, Platform } from 'react-native';
import { Bell, Target as TargetIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useData } from '@/components/contexts/DataContext';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { SettingsSection } from '@/components/settings/SettingsParts';
import type { SettingsStyles } from '@/components/settings/settingsStyles';

// Smart notifications and daily goal. Moved verbatim from the settings screen with their handlers.
export function SmartGoalSections({ styles }: { styles: SettingsStyles }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { smartNotificationsEnabled, setSmartNotificationsEnabled, dailyGoalTarget, setDailyGoalTarget } = useSettings();
  const { entries } = useData();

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

  return (
    <>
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
    </>
  );
}
