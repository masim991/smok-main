import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, AppStateStatus, Platform, Alert } from 'react-native';
import { notify } from '@/components/ui/dialogs';
import i18n from '@/i18n';
import { notificationService, scheduleLocal } from '@/components/services/notifications/LocalNotifications';
import { isInsideRadius, LatLng } from '@/utils/location';
import { appendStayEvent, DETECTION_EVENTS_KEY, DETECTION_OWNER_KEY, DETECTION_MODE_KEY, resolveDetectionMode, LEGACY_AUTO_COUNT_KEY, parseEvents } from '@/lib/detectionCandidates';

export const LOCATION_STAY_TASK = 'location-stay-monitor-task';

type StaySettings = {
  latitude: number | null;
  longitude: number | null;
  radius: number; // meters
};

type PermissionState = {
  locationGranted: boolean;
  backgroundLocationGranted: boolean;
  notificationGranted: boolean;
};

type RuntimeState = {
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

const DEFAULT_SETTINGS: StaySettings = {
  latitude: null,
  longitude: null,
  radius: 50,
};

const DEFAULT_RUNTIME: RuntimeState = {
  inside: false,
  elapsedMs: 0,
  hasNotifiedForCurrentStay: false,
  startTime: null,
};

const STORAGE_KEYS = {
  settings: 'stay_monitor_settings',
  runtime: 'stay_monitor_runtime',
  enabled: 'stay_monitor_enabled',
} as const;

export type LocationStayContextValue = {
  settings: StaySettings;
  setSettings: (s: Partial<StaySettings>) => Promise<void>;
  enabled: boolean;
  // Resolves to whether the feature ended up on.
  toggleEnabled: (on: boolean) => Promise<boolean>;
  permissions: PermissionState;
  runtime: RuntimeState;
  // Resolves to the saved point, or null when permission or the position read failed.
  setFromCurrentLocation: () => Promise<{ latitude: number; longitude: number } | null>;
  requestAllPermissions: () => Promise<boolean>;
};

const LocationStayContext = createContext<LocationStayContextValue | undefined>(undefined);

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

const explainBackground = () => Platform.OS === 'web' ? Promise.resolve(false) : new Promise<boolean>(resolve => {
  Alert.alert(i18n.t('stayAlert.backgroundTitle'), i18n.t('stayAlert.backgroundBody'), [
    { text: i18n.t('stayAlert.backgroundLater'), style: 'cancel', onPress: () => resolve(false) },
    { text: i18n.t('stayAlert.backgroundNext'), onPress: () => resolve(true) },
  ], { cancelable: false });
});

export function LocationStayProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettingsState] = useState<StaySettings>(DEFAULT_SETTINGS);
  const [enabled, setEnabled] = useState<boolean>(false);
  const [permissions, setPermissions] = useState<PermissionState>({
    locationGranted: false,
    backgroundLocationGranted: false,
    notificationGranted: false,
  });
  const [runtime, setRuntime] = useState<RuntimeState>(DEFAULT_RUNTIME);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  // Load persisted state
  useEffect(() => {
    (async () => {
      try {
        const [rawS, rawE, rawR] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.settings),
          AsyncStorage.getItem(STORAGE_KEYS.enabled),
          AsyncStorage.getItem(STORAGE_KEYS.runtime),
        ]);
        if (rawS) setSettingsState(JSON.parse(rawS));
        if (rawE) setEnabled(JSON.parse(rawE));
        if (rawR) setRuntime(JSON.parse(rawR));
      } catch (e) {
        console.error('Failed to load stay monitor state', e);
      }
    })();
  }, []);

  // Sync runtime from storage periodically (so UI reflects background updates)
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (next) => {
      appState.current = next;
      if (next === 'active') {
        try {
          const rawR = await AsyncStorage.getItem(STORAGE_KEYS.runtime);
          if (rawR) setRuntime(JSON.parse(rawR));
          // The user may be back from the phone's settings.
          const [fg, bg] = await Promise.all([Location.getForegroundPermissionsAsync(), Location.getBackgroundPermissionsAsync()]);
          setPermissions(current => ({ ...current, locationGranted: fg.granted, backgroundLocationGranted: bg.granted }));
        } catch {}
      }
    });
    const id = setInterval(async () => {
      try {
        const rawR = await AsyncStorage.getItem(STORAGE_KEYS.runtime);
        if (rawR) setRuntime(JSON.parse(rawR));
      } catch {}
    }, 5000);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, []);

  const setSettings = useCallback(async (patch: Partial<StaySettings>) => {
    setSettingsState((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  // `askBackground` only on the user's own tap: on Android 11+ that question opens the phone's settings.
  const checkPermissions = useCallback(async (askBackground: boolean): Promise<boolean> => {
    try {
      const { status: fg } = await Location.requestForegroundPermissionsAsync();
      const locationGranted = fg === Location.PermissionStatus.GRANTED;

      let backgroundLocationGranted = false;
      if (locationGranted) {
        // Both stores want the reason shown before the background question, which on Android is a settings screen.
        const now = await Location.getBackgroundPermissionsAsync();
        const ask = askBackground && !now.granted && now.canAskAgain && await explainBackground();
        const bg = await (ask ? Location.requestBackgroundPermissionsAsync() : Location.getBackgroundPermissionsAsync());
        backgroundLocationGranted = bg.status === Location.PermissionStatus.GRANTED;
      }

      const notificationGranted = await notificationService.requestPermissions();

      setPermissions({ locationGranted, backgroundLocationGranted, notificationGranted });

      if (!locationGranted || !notificationGranted) {
        return false;
      }
      return true;
    } catch (e) {
      console.error('Permission request failed', e);
      return false;
    }
  }, []);

  const requestAllPermissions = useCallback(() => checkPermissions(true), [checkPermissions]);

  const accuracyInUse = useRef<Location.Accuracy | null>(null);
  // `onlyIfChanged`: GPS costs far more battery, so it is given up again once the phone has network location.
  const startBackgroundUpdates = useCallback(async (onlyIfChanged = false) => {
    const targetSet = settings.latitude != null && settings.longitude != null;
    if (!targetSet) return;
    // With Google's location accuracy off, Balanced never turns GPS on and keeps reporting the old place.
    const { networkAvailable } = await Location.getProviderStatusAsync();
    const accuracy = networkAvailable === false ? Location.Accuracy.High : Location.Accuracy.Balanced;
    if (onlyIfChanged && accuracy === accuracyInUse.current) return;
    // Also when it already runs: the phone keeps the options of the version that started it.
    await Location.startLocationUpdatesAsync(LOCATION_STAY_TASK, {
      accuracy,
      // The time spent is measured only when an update arrives, so someone sitting still must get them too:
      // no distance condition (iOS has no time interval) and no automatic pause.
      timeInterval: 60_000,
      distanceInterval: 0,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: i18n.t('stayAlert.serviceTitle'),
        notificationBody: i18n.t('stayAlert.serviceBody'),
      },
      activityType: Location.ActivityType.Other,
      // No deferredUpdatesDistance: in the background both platforms would then wait for that much movement.
      deferredUpdatesInterval: 60_000,
      mayShowUserSettingsDialog: true,
    });
    accuracyInUse.current = accuracy;
  }, [settings.latitude, settings.longitude]);

  const stopBackgroundUpdates = useCallback(async () => {
    const has = await Location.hasStartedLocationUpdatesAsync(LOCATION_STAY_TASK);
    if (has) await Location.stopLocationUpdatesAsync(LOCATION_STAY_TASK);
  }, []);

  const toggleEnabled = useCallback(async (on: boolean) => {
    if (on) {
      const ok = await requestAllPermissions();
      if (!ok) {
        notify(i18n.t('stayAlert.permissionTitle'), i18n.t('stayAlert.permissionBody'));
        setEnabled(false);
        await AsyncStorage.setItem(STORAGE_KEYS.enabled, JSON.stringify(false));
        return false;
      }
      // Whatever was measured before it was turned off belongs to an earlier stay.
      await AsyncStorage.setItem(STORAGE_KEYS.runtime, JSON.stringify(DEFAULT_RUNTIME));
      setRuntime(DEFAULT_RUNTIME);
      setEnabled(true); // the effect below starts the updates
      await AsyncStorage.setItem(STORAGE_KEYS.enabled, JSON.stringify(true));
      return true;
    }
    setEnabled(false);
    await AsyncStorage.setItem(STORAGE_KEYS.enabled, JSON.stringify(false));
    await stopBackgroundUpdates();
    return false;
  }, [requestAllPermissions, stopBackgroundUpdates]);

  const setFromCurrentLocation = useCallback(async () => {
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      if (perm.status !== Location.PermissionStatus.GRANTED) {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== Location.PermissionStatus.GRANTED) return null;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false });
      const point = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
      await setSettings(point);
      return point;
    } catch (e) {
      console.error('Failed to get current location', e);
      return null;
    }
  }, [setSettings]);

  // Auto-start updates if enabled and permissions ok
  useEffect(() => {
    (async () => {
      if (!enabled) return;
      const ok = await checkPermissions(false);
      if (!ok) {
        setEnabled(false);
        await AsyncStorage.setItem(STORAGE_KEYS.enabled, JSON.stringify(false));
        return;
      }
      await startBackgroundUpdates();
    })().catch(error => console.error('Failed to start stay updates', error));
  }, [enabled, startBackgroundUpdates, checkPermissions]);

  // Android cannot change these options in the background, so this is the moment to do it.
  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active' && accuracyInUse.current !== null) startBackgroundUpdates(true).catch(error => console.error('Failed to update stay accuracy', error));
    });
    return () => sub.remove();
  }, [enabled, startBackgroundUpdates]);

  const value = useMemo<LocationStayContextValue>(() => ({
    settings,
    setSettings,
    enabled,
    toggleEnabled,
    permissions,
    runtime,
    setFromCurrentLocation,
    requestAllPermissions,
  }), [enabled, permissions, requestAllPermissions, runtime, setFromCurrentLocation, setSettings, settings, toggleEnabled]);

  return <LocationStayContext.Provider value={value}>{children}</LocationStayContext.Provider>;
}

export function useLocationStay() {
  const ctx = useContext(LocationStayContext);
  if (!ctx) throw new Error('useLocationStay must be used within LocationStayProvider');
  return ctx;
}
