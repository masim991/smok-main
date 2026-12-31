import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, AppStateStatus, Platform, Alert } from 'react-native';
import { notify } from '@/components/ui/dialogs';
import { useAuth } from '@/contexts/AuthContext';
import i18n from '@/i18n';
import { DEFAULT_RUNTIME, DEFAULT_SETTINGS, LOCATION_STAY_TASK, STORAGE_KEYS, type RuntimeState, type StaySettings } from '@/components/services/location/stayTask';
import { notificationService } from '@/components/services/notifications/LocalNotifications';

type PermissionState = {
  locationGranted: boolean;
  backgroundLocationGranted: boolean;
  notificationGranted: boolean;
};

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
  const { user, loading: authLoading, authError } = useAuth();
  const userId = user?.id;

  // Load what this account saved. A place of another account is erased, never shown.
  useEffect(() => {
    if (!userId) return;
    let current = true;
    (async () => {
      try {
        const owner = await AsyncStorage.getItem(STORAGE_KEYS.owner);
        if (owner && owner !== userId) await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
        await AsyncStorage.setItem(STORAGE_KEYS.owner, userId);
        const [rawS, rawE, rawR] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.settings),
          AsyncStorage.getItem(STORAGE_KEYS.enabled),
          AsyncStorage.getItem(STORAGE_KEYS.runtime),
        ]);
        if (!current) return;
        setSettingsState(rawS ? JSON.parse(rawS) : DEFAULT_SETTINGS);
        setEnabled(rawE ? JSON.parse(rawE) : false);
        setRuntime(rawR ? JSON.parse(rawR) : DEFAULT_RUNTIME);
      } catch (e) {
        console.error('Failed to load stay monitor state', e);
      }
    })();
    return () => { current = false; };
  }, [userId]);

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
      // Both stores want the reason shown before any location question. On Android the background one is a settings screen.
      const now = await Location.getBackgroundPermissionsAsync();
      const ask = askBackground && !now.granted && now.canAskAgain && await explainBackground();
      const { status: fg } = await Location.requestForegroundPermissionsAsync();
      const locationGranted = fg === Location.PermissionStatus.GRANTED;

      let backgroundLocationGranted = false;
      if (locationGranted) {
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

  const wanted = useRef(false);
  useEffect(() => { wanted.current = enabled; }, [enabled]);
  const startedAt = useRef(0);
  const stopBackgroundUpdates = useCallback(async () => {
    wanted.current = false;
    // On Android the library ends its notification only once that service is connected, a moment after the start.
    // Stopped sooner, "checking your location" would stay on the phone although nothing is checked.
    const wait = startedAt.current + 1000 - Date.now();
    if (wait > 0) {
      await new Promise(resolve => setTimeout(resolve, wait));
      if (wanted.current) return; // turned on again meanwhile
    }
    const has = await Location.hasStartedLocationUpdatesAsync(LOCATION_STAY_TASK);
    if (has) await Location.stopLocationUpdatesAsync(LOCATION_STAY_TASK);
  }, []);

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
    startedAt.current = Date.now();
    accuracyInUse.current = accuracy;
    // Starting takes a moment. Turned off or signed out meanwhile, the stop came too early to end it.
    if (!wanted.current) await stopBackgroundUpdates();
  }, [settings.latitude, settings.longitude, stopBackgroundUpdates]);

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

  // Signed out: the switch is behind the sign-in, so the updates stop. Only the user's own sign-out or a deleted account
  // erases the place. After an expired sign-in (`authError`) it waits for the same account.
  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (userId) { wasSignedIn.current = true; return; }
    // The stored sign-in could not be read, so the account may still be signed in.
    if (authLoading || (authError && !wasSignedIn.current)) return;
    const erase = wasSignedIn.current && !authError;
    wasSignedIn.current = false;
    setEnabled(false);
    setSettingsState(DEFAULT_SETTINGS);
    setRuntime(DEFAULT_RUNTIME);
    accuracyInUse.current = null;
    void (async () => {
      if (erase) await AsyncStorage.multiRemove(Object.values(STORAGE_KEYS));
      if (Platform.OS !== 'web') await stopBackgroundUpdates();
    })().catch(error => console.error('Failed to stop stay updates', error));
  }, [userId, authLoading, authError, stopBackgroundUpdates]);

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
