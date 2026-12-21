import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import i18n from '@/i18n';
import {
  buildReminderPlan,
  PROGRESS_ID_PREFIX,
  REMINDER_ID_PREFIX,
  type NotificationTone,
  type WeekendReminderMode,
} from '@/lib/reminderSchedule';

const SMART_ID_PREFIX = 'smart:';
const TONE_MESSAGES: Record<NotificationTone, string> = {
  gentle: 'notifications.messages',
  firm: 'notifications.messagesFirm',
  tough: 'notifications.messagesTough',
};

// Configure notification behavior for local notifications only
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface NotificationSettings {
  enabled: boolean;
  reminderTime: string;
  remindersPerDay: number;
  tone: NotificationTone;
  weekendMode: WeekendReminderMode;
  progressAlerts: boolean;
}

export class LocalNotificationService {
  private static instance: LocalNotificationService;
  
  public static getInstance(): LocalNotificationService {
    if (!LocalNotificationService.instance) {
      LocalNotificationService.instance = new LocalNotificationService();
    }
    return LocalNotificationService.instance;
  }

  // Schedule daily notifications at specific times (HH:MM). Replaces only earlier smart reminders.
  async scheduleSmartReminders(times: string[], message?: string): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await this.cancelByPrefix(SMART_ID_PREFIX);
      for (const t of times) {
        const [hours, minutes] = t.split(':').map(Number);
        await Notifications.scheduleNotificationAsync({
          identifier: `${SMART_ID_PREFIX}${t}`,
          content: {
            title: i18n.t('notifications.reminderTitle'),
            body: message || (i18n.t('notifications.encouragementTitle') as string),
            sound: 'default',
          },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: hours, minute: minutes },
        });
      }
    } catch (error) {
      console.error('Error scheduling smart reminders:', error);
    }
  }

  async requestPermissions(): Promise<boolean> {
    try {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync({
          ios: {
            allowAlert: true,
            allowBadge: false,
            allowSound: true,
          },
        });
        finalStatus = status;
      }
      
      return finalStatus === 'granted';
    } catch (error) {
      console.error('Error requesting local notification permissions:', error);
      return false;
    }
  }

  // Replaces the motivational reminders and the weekly progress note; smart reminders are left alone.
  async scheduleMotivationalReminders(settings: NotificationSettings): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await this.cancelReminders();
      if (!settings.enabled) return;

      const messages = this.getMotivationalMessages(settings.tone);
      for (const item of buildReminderPlan(settings)) {
        const progress = item.kind === 'progress';
        await Notifications.scheduleNotificationAsync({
          identifier: item.id,
          content: {
            title: i18n.t(progress ? 'notifications.progressTitle' : 'notifications.reminderTitle'),
            body: progress ? i18n.t('notifications.progressBody') : messages[item.slot % messages.length],
            sound: 'default',
          },
          trigger: item.weekday === undefined
            ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: item.hour, minute: item.minute }
            : { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: item.weekday, hour: item.hour, minute: item.minute },
        });
      }
    } catch (error) {
      console.error('Error scheduling notifications:', error);
      throw error;
    }
  }

  async scheduleGoalReminder(goalTitle: string, message: string): Promise<void> {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `${i18n.t('notifications.goalTitlePrefix')}${goalTitle}`,
          body: message,
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 2,
          repeats: false,
        },
      });
    } catch (error) {
      console.error('Error scheduling goal reminder:', error);
    }
  }

  async scheduleEncouragementNotification(message: string, delayMinutes: number = 30): Promise<void> {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: i18n.t('notifications.encouragementTitle'),
          body: message,
          sound: 'default',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: delayMinutes * 60,
          repeats: false,
        },
      });
    } catch (error) {
      console.error('Error scheduling encouragement notification:', error);
    }
  }

  async cancelReminders(): Promise<void> {
    await this.cancelByPrefix(REMINDER_ID_PREFIX, PROGRESS_ID_PREFIX);
  }

  async cancelSmartReminders(): Promise<void> {
    await this.cancelByPrefix(SMART_ID_PREFIX);
  }

  // Each kind cancels only its own identifiers so smart and motivational reminders no longer wipe each other.
  // Older installs scheduled without identifiers; those unprefixed repeating reminders are cleared too.
  private async cancelByPrefix(...prefixes: string[]): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      const known = [REMINDER_ID_PREFIX, PROGRESS_ID_PREFIX, SMART_ID_PREFIX];
      for (const n of scheduled) {
        const id = n.identifier;
        const legacyRepeating = !known.some(k => id.startsWith(k)) && (n.trigger as { repeats?: boolean } | null)?.repeats === true;
        if (prefixes.some(p => id.startsWith(p)) || legacyRepeating) {
          await Notifications.cancelScheduledNotificationAsync(id);
        }
      }
    } catch (error) {
      console.error('Error canceling notifications:', error);
    }
  }

  private getMotivationalMessages(tone: NotificationTone): string[] {
    const msgs = i18n.t(TONE_MESSAGES[tone], { returnObjects: true }) as string[];
    return Array.isArray(msgs) && msgs.length > 0 ? msgs : [i18n.t('notifications.encouragementTitle')];
  }
}

export const notificationService = LocalNotificationService.getInstance();