import { DETECTION_MODE_KEY, resolveDetectionMode, type DetectionMode } from '@/lib/detectionCandidates';
import {
  NOTIFICATION_TONE_KEY,
  PROGRESS_ALERTS_KEY,
  resolveTone,
  resolveWeekendMode,
  WEEKEND_REMINDER_MODE_KEY,
  type NotificationTone,
  type WeekendReminderMode,
} from '@/lib/reminderSchedule';
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import i18n from '@/i18n';
import * as Localization from 'expo-localization';

interface SettingsContextType {
  remindersPerDay: number;
  setRemindersPerDay: (count: number) => void;
  notificationsEnabled: boolean;
  setNotificationsEnabled: (enabled: boolean) => void;
  notificationTime: string;
  setNotificationTime: (time: string) => void;
  language: string;
  setLanguage: (lng: string) => void;
  smartNotificationsEnabled: boolean;
  setSmartNotificationsEnabled: (enabled: boolean) => void;
  detectionMode: DetectionMode;
  setDetectionMode: (mode: DetectionMode) => void;
  stayMinutes: number;
  setStayMinutes: (min: number) => void;
  stayNotificationMode: 'once' | 'every_block';
  setStayNotificationMode: (mode: 'once' | 'every_block') => void;
  notificationTone: NotificationTone;
  setNotificationTone: (tone: NotificationTone) => Promise<void>;
  weekendReminderMode: WeekendReminderMode;
  setWeekendReminderMode: (mode: WeekendReminderMode) => Promise<void>;
  progressAlertsEnabled: boolean;
  setProgressAlertsEnabled: (enabled: boolean) => Promise<void>;
  // True once the stored settings were read; stays false after a read error so nothing acts on defaults.
  loaded: boolean;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};

interface SettingsProviderProps {
  children: ReactNode;
}

export const SettingsProvider: React.FC<SettingsProviderProps> = ({ children }) => {
  const [remindersPerDay, setRemindersPerDayState] = useState(3);
  const [notificationsEnabled, setNotificationsEnabledState] = useState(false);
  const [notificationTime, setNotificationTimeState] = useState('09:00');
  const [language, setLanguageState] = useState<string>('en');
  const [smartNotificationsEnabled, setSmartNotificationsEnabledState] = useState<boolean>(false);
  const [detectionMode, setDetectionModeState] = useState<DetectionMode>('confirm');
  const [stayMinutes, setStayMinutesState] = useState<number>(2);
  const [stayNotificationMode, setStayNotificationModeState] = useState<'once' | 'every_block'>('once');
  const [notificationTone, setNotificationToneState] = useState<NotificationTone>('gentle');
  const [weekendReminderMode, setWeekendReminderModeState] = useState<WeekendReminderMode>('same');
  const [progressAlertsEnabled, setProgressAlertsEnabledState] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const [savedReminders, savedNotifications, savedTime, savedLanguage, savedSmart, savedLegacyAutoCount, savedStayMinutes, savedStayNotifMode, savedDetectionMode, savedTone, savedWeekendMode, savedProgressAlerts] = await Promise.all([
        AsyncStorage.getItem('remindersPerDay'),
        AsyncStorage.getItem('notificationsEnabled'),
        AsyncStorage.getItem('notificationTime'),
        AsyncStorage.getItem('language'),
        AsyncStorage.getItem('smartNotificationsEnabled'),
        AsyncStorage.getItem('geofenceAutoCount'),
        AsyncStorage.getItem('stayMinutes'),
        AsyncStorage.getItem('stayNotificationMode'),
        AsyncStorage.getItem(DETECTION_MODE_KEY),
        AsyncStorage.getItem(NOTIFICATION_TONE_KEY),
        AsyncStorage.getItem(WEEKEND_REMINDER_MODE_KEY),
        AsyncStorage.getItem(PROGRESS_ALERTS_KEY),
      ]);
      
      if (savedReminders) {
        setRemindersPerDayState(parseInt(savedReminders, 10));
      }
      if (savedNotifications) {
        setNotificationsEnabledState(savedNotifications === 'true');
      }
      if (savedTime) {
        setNotificationTimeState(savedTime);
      }
      const deviceLng = Localization.getLocales()[0]?.languageCode === 'ko' ? 'ko' : 'en';
      const lngToUse = savedLanguage || deviceLng;
      setLanguageState(lngToUse);
      i18n.changeLanguage(lngToUse);

      if (savedSmart != null) {
        setSmartNotificationsEnabledState(savedSmart === 'true');
      }
      setDetectionModeState(resolveDetectionMode(savedDetectionMode, savedLegacyAutoCount));
      if (savedStayMinutes && !Number.isNaN(Number(savedStayMinutes))) {
        setStayMinutesState(Math.max(1, parseInt(savedStayMinutes, 10)));
      }
      if (savedStayNotifMode === 'once' || savedStayNotifMode === 'every_block') {
        setStayNotificationModeState(savedStayNotifMode);
      }
      setNotificationToneState(resolveTone(savedTone));
      setWeekendReminderModeState(resolveWeekendMode(savedWeekendMode));
      setProgressAlertsEnabledState(savedProgressAlerts === 'true');
      setLoaded(true);
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  };

  // The screen changes at once; a failed save is only logged.
  const save = async (key: string, value: string) => {
    try { await AsyncStorage.setItem(key, value); } catch (error) { console.error(`Error saving setting ${key}:`, error); }
  };

  const setNotificationTone = (tone: NotificationTone) => {
    setNotificationToneState(tone);
    return save(NOTIFICATION_TONE_KEY, tone);
  };

  const setWeekendReminderMode = (mode: WeekendReminderMode) => {
    setWeekendReminderModeState(mode);
    return save(WEEKEND_REMINDER_MODE_KEY, mode);
  };

  const setProgressAlertsEnabled = (enabled: boolean) => {
    setProgressAlertsEnabledState(enabled);
    return save(PROGRESS_ALERTS_KEY, String(enabled));
  };

  const setStayMinutes = (min: number) => {
    const v = Math.max(1, Math.floor(min));
    setStayMinutesState(v);
    return save('stayMinutes', String(v));
  };

  const setStayNotificationMode = (mode: 'once' | 'every_block') => {
    setStayNotificationModeState(mode);
    return save('stayNotificationMode', mode);
  };

  const setRemindersPerDay = (count: number) => {
    setRemindersPerDayState(count);
    return save('remindersPerDay', String(count));
  };

  const setNotificationsEnabled = (enabled: boolean) => {
    setNotificationsEnabledState(enabled);
    return save('notificationsEnabled', String(enabled));
  };

  const setNotificationTime = (time: string) => {
    setNotificationTimeState(time);
    return save('notificationTime', time);
  };

  const setLanguage = async (lng: string) => {
    setLanguageState(lng);
    await save('language', lng);
    i18n.changeLanguage(lng);
  };

  const setSmartNotificationsEnabled = (enabled: boolean) => {
    setSmartNotificationsEnabledState(enabled);
    return save('smartNotificationsEnabled', String(enabled));
  };

  // The old geofenceAutoCount key is left as is; the saved mode takes precedence over it.
  const setDetectionMode = (mode: DetectionMode) => {
    setDetectionModeState(mode);
    return save(DETECTION_MODE_KEY, mode);
  };

  return (
    <SettingsContext.Provider value={{ 
      remindersPerDay, 
      setRemindersPerDay,
      notificationsEnabled,
      setNotificationsEnabled,
      notificationTime,
      setNotificationTime,
      language,
      setLanguage,
      smartNotificationsEnabled,
      setSmartNotificationsEnabled,
      detectionMode,
      setDetectionMode,
      stayMinutes,
      setStayMinutes,
      stayNotificationMode,
      setStayNotificationMode,
      notificationTone,
      setNotificationTone,
      weekendReminderMode,
      setWeekendReminderMode,
      progressAlertsEnabled,
      setProgressAlertsEnabled,
      loaded,
    }}>
      {children}
    </SettingsContext.Provider>
  );
};
