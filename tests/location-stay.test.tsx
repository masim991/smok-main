import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  store: new Map<string, string>(),
  background: true,
  network: true,
  asked: [] as string[],
  started: [] as Record<string, unknown>[],
  sent: [] as string[],
  change: [] as ((state: string) => void)[],
  stopped: 0,
  running: true,
  starting: null as Promise<void> | null,
  auth: { user: { id: 'a' } as { id: string } | null, loading: false, authError: null as string | null },
  task: undefined as undefined | ((event: { data: unknown }) => Promise<void>),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => m.auth }));
vi.mock('react-native', () => ({ Platform: { OS: 'android' }, Alert: { alert: (title: string, _: string, buttons?: { onPress?: () => void }[]) => { m.asked.push(title); buttons?.at(-1)?.onPress?.(); } }, AppState: { currentState: 'active', addEventListener: (_: string, fn: (state: string) => void) => { m.change.push(fn); return { remove() { m.change = m.change.filter(f => f !== fn); } }; } } }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async (k: string) => m.store.get(k) ?? null, setItem: async (k: string, v: string) => { m.store.set(k, v); }, multiRemove: async (ks: string[]) => { ks.forEach(k => m.store.delete(k)); } } }));
vi.mock('expo-task-manager', () => ({ defineTask: (_: string, task: typeof m.task) => { m.task = task; } }));
vi.mock('expo-location', () => ({
  PermissionStatus: { GRANTED: 'granted' }, Accuracy: { Balanced: 3, High: 4 }, ActivityType: { Other: 1 },
  getForegroundPermissionsAsync: async () => ({ status: 'granted', granted: true }),
  requestForegroundPermissionsAsync: async () => ({ status: 'granted' }),
  requestBackgroundPermissionsAsync: async () => { m.asked.push('background'); return { status: m.background ? 'granted' : 'denied' }; },
  getBackgroundPermissionsAsync: async () => ({ status: m.background ? 'granted' : 'denied', granted: m.background, canAskAgain: true }),
  getProviderStatusAsync: async () => ({ networkAvailable: m.network }),
  hasStartedLocationUpdatesAsync: async () => m.running,
  stopLocationUpdatesAsync: async () => { m.stopped += 1; m.running = false; },
  startLocationUpdatesAsync: async (_: string, options: Record<string, unknown>) => { await m.starting; m.started.push(options); m.running = true; },
}));
vi.mock('@/i18n', () => ({ default: { t: (k: string) => k, getFixedT: () => (k: string) => k, language: 'ko' } }));
vi.mock('@/components/services/notifications/LocalNotifications', () => ({
  notificationService: { requestPermissions: async () => true },
  scheduleLocal: async (request: { content: { title: string } }) => { m.sent.push(request.content.title); },
}));

import { LocationStayProvider, useLocationStay } from '../contexts/LocationStayContext';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer | undefined;
let stay: ReturnType<typeof useLocationStay>;
function Probe() { stay = useLocationStay(); return null; }
const target = { latitude: 37.5, longitude: 127, radius: 50 };

beforeEach(() => {
  Object.assign(m, { background: true, network: true, asked: [], started: [], sent: [], stopped: 0, running: true, starting: null, auth: { user: { id: 'a' }, loading: false, authError: null } });
  m.store = new Map([['stay_monitor_settings', JSON.stringify(target)], ['stay_monitor_enabled', 'true']]);
});
afterEach(async () => { await act(async () => { tree?.unmount(); }); });
// A stop right after a start waits until the phone's service is connected.
const settle = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 1050)); });
const launch = () => act(async () => { tree = create(<LocationStayProvider><Probe /></LocationStayProvider>); });

it('restarts at launch without asking again, and keeps running without background permission', async () => {
  m.background = false;
  await launch();
  expect(m.asked).toEqual([]);
  expect(stay.enabled).toBe(true);
  expect(stay.permissions).toMatchObject({ locationGranted: true, backgroundLocationGranted: false });
  await act(async () => { await stay.toggleEnabled(true); });
  expect(m.asked).toEqual(['stayAlert.backgroundTitle', 'background']); // the reason comes first
});

it('stops and forgets the place on sign-out, but not when the phone starts offline', async () => {
  m.auth = { user: null, loading: false, authError: 'offline' };
  await launch();
  expect(m.stopped).toBe(0);
  expect(m.store.has('stay_monitor_settings')).toBe(true);
  const show = (user: { id: string } | null) => act(async () => { m.auth = { ...m.auth, user, authError: null }; tree!.update(<LocationStayProvider><Probe /></LocationStayProvider>); });
  await show({ id: 'a' });
  expect(stay.enabled).toBe(true);
  await show(null);
  await settle();
  expect(m.stopped).toBe(1);
  expect(stay.enabled).toBe(false);
  expect(stay.settings.latitude).toBeNull();
  expect([...m.store.keys()].filter(k => k.startsWith('stay_monitor'))).toEqual([]);
});

const auth = (change: Partial<typeof m.auth>) => act(async () => { m.auth = { ...m.auth, ...change }; tree!.update(<LocationStayProvider><Probe /></LocationStayProvider>); });

it('stops after an expired sign-in, and goes on when the same account is back, also after a restart', async () => {
  await launch();
  await auth({ user: null, authError: 'expired' });
  expect(m.stopped).toBe(0);
  await settle();
  expect(m.stopped).toBe(1);
  expect(stay.enabled).toBe(false);
  await auth({ user: { id: 'a' }, authError: null });
  expect(stay).toMatchObject({ enabled: true, settings: target });
  await auth({ user: null, authError: 'expired' });
  await act(async () => { tree!.unmount(); });
  m.auth = { user: null, loading: false, authError: null };
  m.started = [];
  await launch();
  expect(m.started).toEqual([]);
  await auth({ user: { id: 'a' } });
  expect(stay).toMatchObject({ enabled: true, settings: target });
});

it('does not keep watching the location when the sign-in expires while the updates are starting', async () => {
  let go = () => {};
  m.running = false;
  m.starting = new Promise(resolve => { go = resolve; });
  await launch();
  await auth({ user: null, authError: 'expired' });
  await act(async () => { go(); });
  await settle();
  expect(m.started.length).toBe(1);
  expect(m.running).toBe(false);
});

it('keeps running when the account is back before the stop', async () => {
  await launch();
  await auth({ user: null, authError: 'expired' });
  await auth({ user: { id: 'a' }, authError: null });
  await settle();
  expect(m.running).toBe(true);
});

it('erases the place when another account signs in after an expired sign-in', async () => {
  await launch();
  await auth({ user: null, authError: 'expired' });
  m.started = [];
  await auth({ user: { id: 'b' }, authError: null });
  expect(stay.enabled).toBe(false);
  expect(stay.settings.latitude).toBeNull();
  expect(m.started).toEqual([]);
  expect(m.store.has('stay_monitor_settings')).toBe(false);
});

it('asks the phone for updates that also arrive while the user sits still', async () => {
  await launch();
  // Each of these being set makes Android or iOS hold updates back until the phone moves.
  for (const options of m.started) {
    expect(options.distanceInterval).toBe(0);
    expect(options.deferredUpdatesDistance ?? 0).toBe(0);
    expect(options.pausesUpdatesAutomatically).toBe(false);
  }
  expect(m.started.length).toBeGreaterThan(0);
});

it('uses GPS only when the phone has no network location', async () => {
  await launch();
  expect(m.started.at(-1)?.accuracy).toBe(3);
  await act(async () => { tree!.unmount(); });
  m.network = false;
  await launch();
  expect(m.started.at(-1)?.accuracy).toBe(4);
});

it('gives GPS up again when the app comes back and the phone has network location', async () => {
  m.network = false;
  await launch();
  const back = () => act(async () => { m.change.forEach(fn => fn('active')); });
  const before = m.started.length;
  await back();
  expect(m.started.length).toBe(before); // nothing changed, so the updates are not restarted
  m.network = true;
  await back();
  expect(m.started.length).toBe(before + 1);
  expect(m.started.at(-1)?.accuracy).toBe(3);
});

it('alerts once after staying at the same point for the chosen time', async () => {
  const at = (minutes: number) => m.task!({ data: { locations: [{ coords: target, timestamp: 1_800_000_000_000 + minutes * 60_000 }] } });
  await at(0); await at(1);
  expect(m.sent).toEqual([]);
  await at(2); await at(3);
  expect(m.sent).toEqual(['stayAlert.onceTitle']);
});

it('leaves out the time the phone was off, without starting the stay again', async () => {
  const at = (minutes: number) => m.task!({ data: { locations: [{ coords: target, timestamp: 1_800_000_000_000 + minutes * 60_000 }] } });
  const elapsed = () => JSON.parse(m.store.get('stay_monitor_runtime')!).elapsedMs / 60_000;
  await at(0); await at(1);
  await at(481); // eight hours off
  expect(m.sent).toEqual([]);
  expect(elapsed()).toBe(1);
  await at(482);
  expect(m.sent).toEqual(['stayAlert.onceTitle']);
  await at(962); await at(963); await at(966);
  expect(m.sent).toHaveLength(1);
  expect(elapsed()).toBe(6);
  await at(976); // ten minutes of updates held back still count
  expect(elapsed()).toBe(16);
});

it('is not fooled by an old position that arrives late', async () => {
  const at = (minutes: number) => m.task!({ data: { locations: [{ coords: target, timestamp: 1_800_000_000_000 + minutes * 60_000 }] } });
  await at(0); await at(1); await at(-20); await at(2);
  expect(m.sent).toEqual(['stayAlert.onceTitle']);
});

it('starts a new stay when the alerts are turned on again', async () => {
  const at = (minutes: number) => m.task!({ data: { locations: [{ coords: target, timestamp: 1_800_000_000_000 + minutes * 60_000 }] } });
  await launch();
  await at(0); await at(2);
  await act(async () => { await stay.toggleEnabled(false); await stay.toggleEnabled(true); });
  await at(200); await at(201);
  expect(m.sent).toHaveLength(1);
  await at(202);
  expect(m.sent).toHaveLength(2);
});
