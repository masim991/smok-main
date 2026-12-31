// Measures how long the user stays at the chosen place. The phone runs this task, also while the app is closed, so it reads
// everything from storage. LocationStayContext turns it on and off and shows the result.
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '@/i18n';
import { scheduleLocal } from '@/components/services/notifications/LocalNotifications';
import { appendStayEvent, DETECTION_EVENTS_KEY, DETECTION_MODE_KEY, DETECTION_OWNER_KEY, LEGACY_AUTO_COUNT_KEY, parseEvents, resolveDetectionMode } from '@/lib/detectionCandidates';
import { isInsideRadius, type LatLng } from '@/lib/location';

export const LOCATION_STAY_TASK = 'location-stay-monitor-task';

export type StaySettings = {
  latitude: number | null;
  longitude: number | null;
  radius: number; // meters
};

export type RuntimeState = {
  inside: boolean;
  elapsedMs: number;
  hasNotifiedForCurrentStay: boolean;
  startTime: number | null;
  // Set once the stay has been reported to the detection queue; cleared on leaving the area.
  eventRecordedForStay?: boolean;
  lastNotifiedIndex?: number; // minutes blocks notified since threshold
  lastSeenAt?: number; // time of the latest update
};

// Updates come about every minute. After a longer silence the phone was off or the app was stopped, so nobody knows
// where the user was: that time is left out. Long enough for a restart or a few updates the phone held back.
const MAX_SILENCE_MS = 15 * 60_000;

export const DEFAULT_SETTINGS: StaySettings = {
  latitude: null,
  longitude: null,
  radius: 50,
};

export const DEFAULT_RUNTIME: RuntimeState = {
  inside: false,
  elapsedMs: 0,
  hasNotifiedForCurrentStay: false,
  startTime: null,
};

export const STORAGE_KEYS = {
  settings: 'stay_monitor_settings',
  runtime: 'stay_monitor_runtime',
  enabled: 'stay_monitor_enabled',
  // The account the place belongs to.
  owner: 'stay_monitor_place_owner',
} as const;

// Define background task once
TaskManager.defineTask(LOCATION_STAY_TASK, async ({ data, error }) => {
  if (error) {
    console.error('Location task error', error);
    return;
  }
  const { locations } = (data || {}) as any;
  if (!locations || locations.length === 0) return;

  const rawSettings = await AsyncStorage.getItem(STORAGE_KEYS.settings);
  const rawRuntime = await AsyncStorage.getItem(STORAGE_KEYS.runtime);

  const settings: StaySettings = rawSettings ? JSON.parse(rawSettings) : DEFAULT_SETTINGS;
  let runtime: RuntimeState = rawRuntime ? JSON.parse(rawRuntime) : DEFAULT_RUNTIME;

  const targetSet = settings.latitude != null && settings.longitude != null;
  if (!targetSet) {
    return;
  }

  const center: LatLng = { latitude: settings.latitude as number, longitude: settings.longitude as number };
  const radius = settings.radius ?? 50;
  // Load configurable behavior from SettingsContext storage
  const savedStayMinutes = await AsyncStorage.getItem('stayMinutes');
  const savedNotifMode = await AsyncStorage.getItem('stayNotificationMode');
  const mode = resolveDetectionMode(await AsyncStorage.getItem(DETECTION_MODE_KEY), await AsyncStorage.getItem(LEGACY_AUTO_COUNT_KEY));
  const stayMinutes = Math.max(1, parseInt(savedStayMinutes || '2', 10));
  const notificationMode: 'once' | 'every_block' = savedNotifMode === 'every_block' ? 'every_block' : 'once';

  for (const loc of locations) {
    const current: LatLng = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
    const inside = isInsideRadius(current, center, radius);
    // Indoors a position can be 100 m off. One that may still be inside must not end the stay, or coming "back" counts it twice.
    if (!inside && runtime.inside && isInsideRadius(current, center, radius + Math.max(0, loc.coords.accuracy ?? 0))) continue;
    const at = (loc.timestamp as number) ?? Date.now();
    const silence = at - (runtime.lastSeenAt ?? at);
    runtime.lastSeenAt = Math.max(runtime.lastSeenAt ?? at, at); // an old cached position can arrive late

    if (inside) {
      if (!runtime.inside) {
        runtime.inside = true;
        runtime.startTime = at;
        runtime.elapsedMs = 0;
        runtime.hasNotifiedForCurrentStay = false;
      } else {
        // Moving the start keeps the same stay, so it is neither alerted nor recorded a second time.
        const start = (runtime.startTime ?? at) + (silence > MAX_SILENCE_MS ? silence : 0);
        runtime.startTime = start;
        runtime.elapsedMs = Math.max(runtime.elapsedMs, at - start);
      }

      const thresholdMs = stayMinutes * 60 * 1000;
      if (runtime.elapsedMs >= thresholdMs) {
        // Count per threshold block: floor(elapsed / threshold)
        const blocks = Math.floor(runtime.elapsedMs / thresholdMs); // 1..N
        // One event per stay for the detection queue. Signed out (no owner) it is discarded, as decided.
        if (mode !== 'off' && !runtime.eventRecordedForStay) {
          const owner = await AsyncStorage.getItem(DETECTION_OWNER_KEY);
          if (owner) {
            const events = parseEvents(await AsyncStorage.getItem(DETECTION_EVENTS_KEY));
            await AsyncStorage.setItem(DETECTION_EVENTS_KEY, JSON.stringify(appendStayEvent(events, owner, runtime.startTime ?? at, at)));
          }
          runtime.eventRecordedForStay = true;
        }

        // Notifications. The app may be closed, so SettingsProvider has not applied the saved language to i18n.
        const t = i18n.getFixedT((await AsyncStorage.getItem('language')) ?? i18n.language);
        if (notificationMode === 'once') {
          if (!runtime.hasNotifiedForCurrentStay) {
            try {
              await scheduleLocal({
                content: {
                  title: t('stayAlert.onceTitle'),
                  body: t('stayAlert.onceBody'),
                  sound: true,
                },
                trigger: null,
              });
              runtime.hasNotifiedForCurrentStay = true;
            } catch (e) {
              console.error('Failed to schedule notification', e);
            }
          }
        } else {
          // every_block: notify once per block
          const lastN = runtime.lastNotifiedIndex ?? 0;
          if (blocks > lastN) {
            try {
              await scheduleLocal({
                content: {
                  title: t('stayAlert.blockTitle'),
                  body: t('stayAlert.blockBody', { minutes: stayMinutes, block: blocks }),
                  sound: false,
                },
                trigger: null,
              });
              runtime.lastNotifiedIndex = blocks;
            } catch (e) {
              console.error('Failed to schedule per-block notification', e);
            }
          }
        }
      }
    } else {
      runtime.inside = false;
      runtime.startTime = null;
      runtime.elapsedMs = 0;
      runtime.hasNotifiedForCurrentStay = false;
      runtime.eventRecordedForStay = false;
      runtime.lastNotifiedIndex = 0;
    }
  }

  await AsyncStorage.setItem(STORAGE_KEYS.runtime, JSON.stringify(runtime));
});
