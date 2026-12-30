import React from 'react';
import { expect, it, vi } from 'vitest';
import { act, create } from 'react-test-renderer';
import { SettingsProvider, useSettings } from '../contexts/SettingsContext';

const saved: Record<string, string> = vi.hoisted(() => ({
  remindersPerDay: '7', notificationsEnabled: 'true', notificationTime: '18:00', language: 'ko', smartNotificationsEnabled: 'true',
  dailyGoalTarget: '4', wearableDetectionEnabled: 'true', audioDetectionEnabled: 'false', stayMinutes: '9', stayNotificationMode: 'every_block',
}));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async (key: string) => saved[key] ?? null, setItem: vi.fn() } }));
vi.mock('@/i18n', () => ({ default: { changeLanguage: vi.fn() } }));
vi.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'ja' }] }));

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

// The values are read by position from one Promise.all, so a missing key would shift every later setting.
it('loads each stored setting into its own field', async () => {
  let settings!: ReturnType<typeof useSettings>;
  function Probe() { settings = useSettings(); return null; }
  await act(async () => { create(<SettingsProvider><Probe /></SettingsProvider>); });
  expect(settings).toMatchObject({
    remindersPerDay: 7, notificationsEnabled: true, notificationTime: '18:00', language: 'ko', smartNotificationsEnabled: true,
    stayMinutes: 9, stayNotificationMode: 'every_block', detectionMode: 'confirm', loaded: true,
  });
});

// Otherwise dates would be Japanese inside English text, and neither language would be selected.
it('uses English on a phone set to a language the app does not have', async () => {
  delete saved.language;
  let settings!: ReturnType<typeof useSettings>;
  function Probe() { settings = useSettings(); return null; }
  await act(async () => { create(<SettingsProvider><Probe /></SettingsProvider>); });
  expect(settings.language).toBe('en');
});
