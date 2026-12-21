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
  dailyGoalTarget: number;
  setDailyGoalTarget: (value: number) => void;
  detectionMode: DetectionMode;
  setDetectionMode: (mode: DetectionMode) => void;
  wearableDetectionEnabled: boolean;
  setWearableDetectionEnabled: (enabled: boolean) => void;
  audioDetectionEnabled: boolean;
  setAudioDetectionEnabled: (enabled: boolean) => void;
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
  const [dailyGoalTarget, setDailyGoalTargetState] = useState<number>(0);
  const [detectionMode, setDetectionModeState] = useState<DetectionMode>('confirm');
  const [wearableDetectionEnabled, setWearableDetectionEnabledState] = useState<boolean>(false);
  const [audioDetectionEnabled, setAudioDetectionEnabledState] = useState<boolean>(false);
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
      const [savedReminders, savedNotifications, savedTime, savedLanguage, savedSmart, savedDailyGoal, savedLegacyAutoCount, savedWearableEnabled, savedAudioEnabled, savedStayMinutes, savedStayNotifMode, savedDetectionMode, savedTone, savedWeekendMode, savedProgressAlerts] = await Promise.all([
        AsyncStorage.getItem('remindersPerDay'),
        AsyncStorage.getItem('notificationsEnabled'),
        AsyncStorage.getItem('notificationTime'),
        AsyncStorage.getItem('language'),
        AsyncStorage.getItem('smartNotificationsEnabled'),
        AsyncStorage.getItem('dailyGoalTarget'),
        AsyncStorage.getItem('geofenceAutoCount'),
        AsyncStorage.getItem('wearableDetectionEnabled'),
        AsyncStorage.getItem('audioDetectionEnabled'),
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
      const deviceLng = Localization.getLocales()[0]?.languageCode ?? 'en';
      const lngToUse = savedLanguage || deviceLng;
      setLanguageState(lngToUse);
      i18n.changeLanguage(lngToUse);

      if (savedSmart != null) {
        setSmartNotificationsEnabledState(savedSmart === 'true');
      }
      if (savedDailyGoal != null && !Number.isNaN(Number(savedDailyGoal))) {
        setDailyGoalTargetState(parseInt(savedDailyGoal, 10));
      }
      setDetectionModeState(resolveDetectionMode(savedDetectionMode, savedLegacyAutoCount));
      if (savedWearableEnabled != null) {
        setWearableDetectionEnabledState(savedWearableEnabled === 'true');
      }
      if (savedAudioEnabled != null) {
        setAudioDetectionEnabledState(savedAudioEnabled === 'true');
      }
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

  const setNotificationTone = async (tone: NotificationTone) => {
    setNotificationToneState(tone);
    try { await AsyncStorage.setItem(NOTIFICATION_TONE_KEY, tone); } catch (error) { console.error('Error saving notification tone:', error); }
  };

  const setWeekendReminderMode = async (mode: WeekendReminderMode) => {
    setWeekendReminderModeState(mode);
    try { await AsyncStorage.setItem(WEEKEND_REMINDER_MODE_KEY, mode); } catch (error) { console.error('Error saving weekend reminder mode:', error); }
  };

  const setProgressAlertsEnabled = async (enabled: boolean) => {
    setProgressAlertsEnabledState(enabled);
    try { await AsyncStorage.setItem(PROGRESS_ALERTS_KEY, String(enabled)); } catch (error) { console.error('Error saving progress alerts:', error); }
  };

  const setStayMinutes = async (min: number) => {
    try {
      const v = Math.max(1, Math.floor(min));
      setStayMinutesState(v);
      await AsyncStorage.setItem('stayMinutes', String(v));
    } catch (error) {
      console.error('Error saving stay minutes:', error);
    }
  };

  const setStayNotificationMode = async (mode: 'once' | 'every_block') => {
    try {
      setStayNotificationModeState(mode);
      await AsyncStorage.setItem('stayNotificationMode', mode);
    } catch (error) {
      console.error('Error saving stay notification mode:', error);
    }
  };

  const setRemindersPerDay = async (count: number) => {
    try {
      setRemindersPerDayState(count);
      await AsyncStorage.setItem('remindersPerDay', count.toString());
    } catch (error) {
      console.error('Error saving reminders setting:', error);
    }
  };

  const setNotificationsEnabled = async (enabled: boolean) => {
    try {
      setNotificationsEnabledState(enabled);
      await AsyncStorage.setItem('notificationsEnabled', enabled.toString());
    } catch (error) {
      console.error('Error saving notifications setting:', error);
    }
  };

  const setNotificationTime = async (time: string) => {
    try {
      setNotificationTimeState(time);
      await AsyncStorage.setItem('notificationTime', time);
    } catch (error) {
      console.error('Error saving notification time:', error);
    }
  };

  const setLanguage = async (lng: string) => {
    try {
      setLanguageState(lng);
      await AsyncStorage.setItem('language', lng);
      i18n.changeLanguage(lng);
    } catch (error) {
      console.error('Error saving language:', error);
    }
  };

  // Added in Step 3: smart notifications toggle
  const setSmartNotificationsEnabled = async (enabled: boolean) => {
    try {
      setSmartNotificationsEnabledState(enabled);
      await AsyncStorage.setItem('smartNotificationsEnabled', String(enabled));
    } catch (error) {
      console.error('Error saving smart notifications setting:', error);
    }
  };

  // Added in Step 3: daily goal target value
  const setDailyGoalTarget = async (value: number) => {
    try {
      setDailyGoalTargetState(value);
      await AsyncStorage.setItem('dailyGoalTarget', String(value));
    } catch (error) {
      console.error('Error saving daily goal target:', error);
    }
  };

  // The old geofenceAutoCount key is left as is; the saved mode takes precedence over it.
  const setDetectionMode = async (mode: DetectionMode) => {
    try {
      setDetectionModeState(mode);
      await AsyncStorage.setItem(DETECTION_MODE_KEY, mode);
    } catch (error) {
      console.error('Error saving detection mode:', error);
    }
  };

  const setWearableDetectionEnabled = async (enabled: boolean) => {
    try {
      setWearableDetectionEnabledState(enabled);
      await AsyncStorage.setItem('wearableDetectionEnabled', String(enabled));
    } catch (error) {
      console.error('Error saving wearable detection setting:', error);
    }
  };

  const setAudioDetectionEnabled = async (enabled: boolean) => {
    try {
      setAudioDetectionEnabledState(enabled);
      await AsyncStorage.setItem('audioDetectionEnabled', String(enabled));
    } catch (error) {
      console.error('Error saving audio detection setting:', error);
    }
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
      dailyGoalTarget,
      setDailyGoalTarget,
      detectionMode,
      setDetectionMode,
      wearableDetectionEnabled,
      setWearableDetectionEnabled,
      audioDetectionEnabled,
      setAudioDetectionEnabled,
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