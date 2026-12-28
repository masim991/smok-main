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

// The only handler; the root layout loads this file through LocationStayContext. Silent while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// Never change this id or its importance: Android keeps the first values and the user's own choices per id.
const CHANNEL_ID = 'default';

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: i18n.t('notifications.channelName'),
    importance: Notifications.AndroidImportance.HIGH,
  });
}

// Every notification goes through here so that Android files it under the named channel.
export async function scheduleLocal(request: Notifications.NotificationRequestInput): Promise<string> {
  if (Platform.OS !== 'android') return Notifications.scheduleNotificationAsync(request);
  await ensureChannel();
  return Notifications.scheduleNotificationAsync({
    ...request,
    trigger: { ...(request.trigger as object | null), channelId: CHANNEL_ID } as Notifications.NotificationTriggerInput,
  });
}

// iOS reports a calendar trigger with a flag, Android a daily or weekly one without it.
const repeats = (trigger: unknown) => {
  const { repeats: flag, type } = (trigger ?? {}) as { repeats?: boolean; type?: string };
  return flag === true || type === 'daily' || type === 'weekly';
};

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
  // Cancel-then-schedule runs one at a time; overlapping runs used to leave the earlier plan's notifications behind.
  private queue: Promise<unknown> = Promise.resolve();

  private serial<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }
  
  public static getInstance(): LocalNotificationService {
    if (!LocalNotificationService.instance) {
      LocalNotificationService.instance = new LocalNotificationService();
    }
    return LocalNotificationService.instance;
  }

  // Schedule daily notifications at specific times (HH:MM). Replaces only earlier smart reminders.
  scheduleSmartReminders(times: string[], message?: string): Promise<void> {
    return this.serial(() => this.scheduleSmartNow(times, message));
  }

  private async scheduleSmartNow(times: string[], message?: string): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await this.cancelByPrefix(SMART_ID_PREFIX);
      for (const t of times) {
        const [hours, minutes] = t.split(':').map(Number);
        await scheduleLocal({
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
      await ensureChannel(); // Android 13 can ask for permission only once a channel exists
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
  scheduleMotivationalReminders(settings: NotificationSettings): Promise<void> {
    return this.serial(() => this.scheduleMotivationalNow(settings));
  }

  private async scheduleMotivationalNow(settings: NotificationSettings): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      await this.cancelByPrefix(REMINDER_ID_PREFIX, PROGRESS_ID_PREFIX);
      if (!settings.enabled) return;

      const messages = this.getMotivationalMessages(settings.tone);
      for (const item of buildReminderPlan(settings)) {
        const progress = item.kind === 'progress';
        await scheduleLocal({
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
      await scheduleLocal({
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
      await scheduleLocal({
        content: {
          title: i18n.t('notifications.encouragementTitle'),
          body: message,
          sound: 'default',
        },
        // iOS rejects a zero-second interval, so "now" has no trigger.
        trigger: delayMinutes <= 0 ? null : {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: delayMinutes * 60,
          repeats: false,
        },
      });
    } catch (error) {
      console.error('Error scheduling encouragement notification:', error);
    }
  }

  cancelReminders(): Promise<void> {
    return this.serial(() => this.cancelByPrefix(REMINDER_ID_PREFIX, PROGRESS_ID_PREFIX));
  }

  cancelSmartReminders(): Promise<void> {
    return this.serial(() => this.cancelByPrefix(SMART_ID_PREFIX));
  }

  // The times ("HH:MM") smart reminders are set for right now.
  async smartReminderTimes(): Promise<string[]> {
    if (Platform.OS === 'web') return [];
    return this.serial(async () => (await Notifications.getAllScheduledNotificationsAsync())
      .filter(n => n.identifier.startsWith(SMART_ID_PREFIX))
      .map(n => n.identifier.slice(SMART_ID_PREFIX.length))
      .sort());
  }

  // Older versions scheduled reminders without identifiers or under another prefix. Returns how many repeating ones
  // without a known prefix were cancelled; the caller then rebuilds both kinds.
  cancelLegacyReminders(): Promise<number> {
    return this.serial(async () => {
      if (Platform.OS === 'web') return 0;
      try {
        const known = [REMINDER_ID_PREFIX, PROGRESS_ID_PREFIX, SMART_ID_PREFIX];
        const legacy = (await Notifications.getAllScheduledNotificationsAsync()).filter(n =>
          !known.some(k => n.identifier.startsWith(k)) && repeats(n.trigger));
        for (const n of legacy) await Notifications.cancelScheduledNotificationAsync(n.identifier);
        return legacy.length;
      } catch (error) {
        console.error('Error canceling legacy reminders:', error);
        return 0;
      }
    });
  }

  private async cancelByPrefix(...prefixes: string[]): Promise<void> {
    if (Platform.OS === 'web') return;
    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      for (const n of scheduled) {
        if (prefixes.some(p => n.identifier.startsWith(p))) {
          await Notifications.cancelScheduledNotificationAsync(n.identifier);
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