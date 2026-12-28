import React, { useRef } from 'react';
import { View, Text, Pressable, Switch, Platform, useWindowDimensions } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { notificationService, type NotificationSettings } from '@/components/services/notifications/LocalNotifications';
import { SettingsSection } from '@/components/settings/SettingsParts';
import { Banner } from '@/components/ui/Banner';
import { notify } from '@/components/ui/dialogs';
import { Stepper } from '@/components/ui/Stepper';
import type { SettingsStyles } from '@/components/settings/settingsStyles';
import { clockText } from '@/lib/entryTime';
import { reminderTimes, type NotificationTone, type WeekendReminderMode } from '@/lib/reminderSchedule';

const REMINDER_TIMES = ['07:00', '09:00', '12:00', '18:00', '21:00'];
const TONES: NotificationTone[] = ['gentle', 'firm', 'tough'];
const WEEKEND_MODES: WeekendReminderMode[] = ['same', 'fewer', 'none'];

// Local notifications and reminders.
export function NotificationSections({ styles }: { styles: SettingsStyles }) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const { fontScale } = useWindowDimensions();
  const {
    remindersPerDay,
    setRemindersPerDay,
    notificationsEnabled,
    setNotificationsEnabled: setNotificationsEnabledContext,
    notificationTime,
    setNotificationTime: setNotificationTimeContext,
    notificationTone,
    setNotificationTone,
    weekendReminderMode,
    setWeekendReminderMode,
    progressAlertsEnabled,
    setProgressAlertsEnabled,
  } = useSettings();

  // Every time a reminder rings, not only the first one.
  const planned = reminderTimes({ reminderTime: notificationTime, remindersPerDay, weekendMode: weekendReminderMode });
  const clocks = (times: string[]) => times.map(time => clockText(time, i18n.language)).join(', ');
  const timesText = planned.weekday.length === 0 ? ''
    : planned.weekend.length === planned.weekday.length ? t('settings.reminders.times', { times: clocks(planned.weekday) })
    : [
      t('settings.reminders.timesWeekday', { times: clocks(planned.weekday) }),
      planned.weekend.length ? t('settings.reminders.timesWeekend', { times: clocks(planned.weekend) }) : t('settings.reminders.timesNoWeekend'),
    ].join('\n');

  // Latest preferences, updated on every render and immediately on each change, so two quick changes
  // before a re-render still schedule from both instead of from a stale render.
  const saved: NotificationSettings = {
    enabled: true,
    reminderTime: notificationTime,
    remindersPerDay,
    tone: notificationTone,
    weekendMode: weekendReminderMode,
    progressAlerts: progressAlertsEnabled,
  };
  const latest = useRef(saved);
  latest.current = saved;

  // Every reminder preference goes through here so the schedule always matches what is saved.
  const reschedule = async (changes: Partial<NotificationSettings> = {}) => {
    latest.current = { ...latest.current, ...changes };
    try {
      await notificationService.scheduleMotivationalReminders(latest.current);
    } catch (error) {
      console.error('Error updating notification schedule:', error);
    }
  };

  // 알림 온/오프 스위치 핸들러
  const toggleNotifications = async (value: boolean) => {
    try {
      if (value) {
        const hasPermission = await notificationService.requestPermissions();
        await setNotificationsEnabledContext(hasPermission);

        if (hasPermission) {
          await reschedule();
          notify(
            t('settings.local.enabledTitle'),
            timesText || t('settings.reminders.dailyDesc')
          );
        } else {
          notify(
            t('settings.local.permissionTitle'),
            t('settings.local.permissionBody')
          );
        }
      } else {
        await setNotificationsEnabledContext(false);
        // Preferences stay saved; only the scheduled reminders go.
        await notificationService.cancelReminders();
      }
    } catch (error) {
      console.error('Error toggling notifications:', error);
      await setNotificationsEnabledContext(false);
    }
  };

  const update = async <K extends keyof NotificationSettings>(
    save: (value: NotificationSettings[K]) => unknown,
    key: K,
    value: NotificationSettings[K],
  ) => {
    await save(value);
    if (notificationsEnabled) await reschedule({ [key]: value } as Partial<NotificationSettings>);
  };

  // One row of mutually exclusive choices (radio semantics; aria-checked for react-native-web).
  const choices = <T extends string>(label: string, options: T[], selected: T, text: (o: T) => string, pick: (o: T) => void, columns?: number) => (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(o => {
        const checked = o === selected;
        return (
          <Pressable
            key={o}
            accessibilityRole="radio"
            accessibilityLabel={text(o)}
            accessibilityState={{ checked }}
            aria-checked={checked}
            onPress={() => pick(o)}
            style={state => [
              styles.choice,
              columns ? { flexGrow: 0, flexBasis: columns === 3 ? '31%' : '48%', paddingHorizontal: 4 } : null,
              { borderColor: checked ? colors.primary : colors.control, backgroundColor: checked ? colors.primary : colors.surface },
              (state as { focused?: boolean }).focused && styles.radioFocus,
            ]}
          >
            <Text style={[styles.choiceText, { color: checked ? colors.onPrimary : colors.text }]}>{text(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <>
        <SettingsSection
          title={t('settings.notifications')}
        >
          {Platform.OS === 'web' ? <Banner tone="info" message={t('settings.local.webOnly')} /> : null}
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <Pressable accessible={false} focusable={false} style={styles.settingText} onPress={() => { void toggleNotifications(!notificationsEnabled); }}>
                <Text style={styles.settingDescription}>
                  {notificationsEnabled ? t('settings.enableLocalDescOn') : t('settings.enableLocalDescOff')}
                </Text>
              </Pressable>
              <Switch
                value={notificationsEnabled}
                accessibilityLabel={t('settings.enableLocal')}
                onValueChange={toggleNotifications}
                trackColor={{ false: colors.control, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {notificationsEnabled && (
              <>
                <View>
                  <Text style={[styles.settingLabel, { marginBottom: 8 }]}>{t('settings.dailyReminderTime')}</Text>
                  {choices(t('settings.dailyReminderTime'), REMINDER_TIMES, notificationTime, o => clockText(o, i18n.language),
                    o => { void update(setNotificationTimeContext, 'reminderTime', o); }, fontScale > 1.15 ? 2 : 3)}
                  <Text style={[styles.settingDescription, { marginTop: 8 }]}>
                    {t('settings.firstReminderAt')}
                  </Text>
                </View>

                <View style={styles.settingRow}>
                  <View style={styles.settingText}>
                    <Text style={styles.settingLabel}>
                      {t('settings.reminders.daily')}
                    </Text>
                    <Text style={styles.settingDescription}>
                      {t('settings.reminders.dailyDesc')}
                    </Text>
                  </View>
                  <Stepper
                    label={t('settings.reminders.daily')}
                    value={remindersPerDay}
                    min={0}
                    max={10}
                    onChange={n => { void update(setRemindersPerDay, 'remindersPerDay', n); }}
                  />
                </View>

                <View>
                  <Text style={styles.settingLabel}>{t('settings.reminders.weekend')}</Text>
                  <Text style={[styles.settingDescription, { marginBottom: 8 }]}>{t('settings.reminders.weekendDesc')}</Text>
                  {choices(t('settings.reminders.weekend'), WEEKEND_MODES, weekendReminderMode, o => t(`settings.reminders.weekendDialog.${o}`),
                    o => { void update(setWeekendReminderMode, 'weekendMode', o); })}
                  {timesText ? (
                    <Text style={[styles.settingLabel, { marginTop: 12 }]}>{timesText}</Text>
                  ) : null}
                  {planned.weekday.length > 0 && planned.weekday.length < remindersPerDay ? (
                    <Text style={[styles.settingDescription, { marginTop: 4 }]}>{t('settings.reminders.noNight')}</Text>
                  ) : null}
                </View>

                <View>
                  <Text style={[styles.settingLabel, { marginBottom: 8 }]}>{t('settings.motivation.title')}</Text>
                  {choices(t('settings.motivation.title'), TONES, notificationTone, o => t(`settings.motivation.${o}`),
                    o => { void update(setNotificationTone, 'tone', o); })}
                </View>

                <View style={styles.settingRow}>
                  <Pressable accessible={false} focusable={false} style={styles.settingText} onPress={() => { void update(setProgressAlertsEnabled, 'progressAlerts', !progressAlertsEnabled); }}>
                    <Text style={styles.settingLabel}>{t('settings.progress.title')}</Text>
                    <Text style={styles.settingDescription}>{t('settings.progress.body')}</Text>
                  </Pressable>
                  <Switch
                    value={progressAlertsEnabled}
                    onValueChange={v => { void update(setProgressAlertsEnabled, 'progressAlerts', v); }}
                    accessibilityLabel={t('settings.progress.title')}
                    trackColor={{ false: colors.control, true: colors.primary }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </>
            )}
          </View>
        </SettingsSection>
    </>
  );
}
