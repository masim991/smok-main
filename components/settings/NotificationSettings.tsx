import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Switch } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useData } from '@/components/contexts/DataContext';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { SettingsSection } from '@/components/settings/SettingsParts';
import { Button } from '@/components/ui/Button';
import { notify } from '@/components/ui/dialogs';
import { clockText } from '@/lib/entryTime';
import { peakHours } from '@/lib/peakHours';
import type { SettingsStyles } from '@/components/settings/settingsStyles';

// Smart notifications at the user's peak hours.
export function SmartSection({ styles }: { styles: SettingsStyles }) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const { smartNotificationsEnabled, setSmartNotificationsEnabled } = useSettings();
  const { entries } = useData();

  // 스마트 알림: 최근 데이터에서 상위 피크 시간대(최대 3개)를 계산해 예약
  const computePeakHours = () => peakHours(entries).sort();
  const timesText = (times: string[]) => t('settings.smart.enabledBody', { times: times.map(time => clockText(time, i18n.language)).join(', ') });

  // What is really scheduled; new logs change it only after "update times".
  const [scheduled, setScheduled] = useState<string[]>([]);
  useEffect(() => {
    if (!smartNotificationsEnabled) return;
    notificationService.smartReminderTimes().then(setScheduled).catch(e => console.error('Error reading smart reminders:', e));
  }, [smartNotificationsEnabled]);

  const toggleSmartNotifications = async (value: boolean) => {
    try {
      await setSmartNotificationsEnabled(value);
      if (value) {
        const hasPermission = await notificationService.requestPermissions();
        if (!hasPermission) {
          await setSmartNotificationsEnabled(false);
          notify(t('settings.smart.permissionTitle'), t('settings.smart.permissionBody'));
          return;
        }
        const times = computePeakHours();
        await notificationService.scheduleSmartReminders(times);
        setScheduled(times);
        notify(t('settings.smart.enabledTitle'), timesText(times));
      } else {
        await notificationService.cancelSmartReminders();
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
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <Pressable accessible={false} focusable={false} style={styles.settingText} onPress={() => { void toggleSmartNotifications(!smartNotificationsEnabled); }}>
                <Text style={styles.settingDescription}>
                  {t('settings.smart.desc')}
                </Text>
              </Pressable>
              <Switch
                accessibilityLabel={t('settings.smart.title')}
                value={smartNotificationsEnabled}
                onValueChange={toggleSmartNotifications}
                trackColor={{ false: colors.textSecondary, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {smartNotificationsEnabled && scheduled.length ? <Text style={styles.settingLabel}>{timesText(scheduled)}</Text> : null}
            {smartNotificationsEnabled ? (
              <Button
                label={t('settings.smart.optimizeNow')}
                variant="secondary"
                onPress={async () => {
                  const times = computePeakHours();
                  await notificationService.scheduleSmartReminders(times);
                  setScheduled(times);
                  notify(t('settings.smart.optimizedTitle'), timesText(times));
                }}
              />
            ) : null}
          </View>
        </SettingsSection>
    </>
  );
}
