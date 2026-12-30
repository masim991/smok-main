import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ entries: [] as { id: string; date: string; count: number; notes?: string }[], addEntry: vi.fn(async () => {}), report: vi.fn(async () => {}), alert: vi.fn() }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/components/contexts/DataContext', () => ({ useData: () => ({ entries: mocks.entries, addEntry: mocks.addEntry }) }));
vi.mock('@/components/services/notifications/LocalNotifications', () => ({ notificationService: { scheduleEncouragementNotification: mocks.alert } }));
vi.mock('@/contexts/DetectionContext', () => ({ useDetection: () => ({ report: mocks.report }) }));
vi.mock('@/contexts/SettingsContext', () => ({ useSettings: () => ({ detectionMode: 'auto' }) }));

import { useZoneVisits } from '../components/map/useZoneVisits';
import type { SmokingZone } from '../lib/supabase';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const here = { latitude: 37.5, longitude: 127 };
const zones = [{ id: 'z1', title: 'Zone', ...here } as SmokingZone];
const MINUTE = 60_000;
let tree: ReactTestRenderer;
let check: ReturnType<typeof useZoneVisits>['checkZoneEntry'];
function Probe() { check = useZoneVisits(zones).checkZoneEntry; return null; }
const seenAt = (minutes: number) => act(async () => { vi.setSystemTime(minutes * MINUTE); check(here); });

beforeEach(async () => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.entries = [];
  await act(async () => { tree = create(<Probe />); });
});
afterEach(async () => { await act(async () => { tree.unmount(); }); vi.useRealTimers(); });

it('logs one cigarette after three minutes at a zone, also when the phone was locked for a few of them', async () => {
  await seenAt(0);
  await seenAt(1);
  expect(mocks.addEntry).not.toHaveBeenCalled();
  await seenAt(6);
  await seenAt(7);
  expect(mocks.addEntry).toHaveBeenCalledTimes(1);
  expect(mocks.alert).toHaveBeenCalledTimes(1);
});

it('does not count the hours the app was away as time at the zone', async () => {
  await seenAt(0);
  await seenAt(1);
  await seenAt(180);
  await seenAt(181);
  expect(mocks.addEntry).not.toHaveBeenCalled();
  await seenAt(182);
  expect(mocks.addEntry).toHaveBeenCalledTimes(1);
});

it('does not log a visit that the stay alert has already logged', async () => {
  mocks.entries = [{ id: 'stay', date: new Date(2 * MINUTE).toISOString(), count: 1, notes: '[#geofence] dwell' }];
  await act(async () => { tree.update(<Probe />); });
  await seenAt(0);
  await seenAt(4);
  await seenAt(5);
  expect(mocks.addEntry).not.toHaveBeenCalled();
});
