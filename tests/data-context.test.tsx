import React from 'react';
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import i18n from 'i18next';
import ko from '../locales/ko.json';
import { DataProvider, useData, type Goal, type SmokeEntry } from '../components/contexts/DataContext';
import { accountDataKey } from '../lib/syncPolicy';
import { goalToRemote } from '../lib/remoteRecords';

const mocks = vi.hoisted(() => ({
  user: null as null | { id: string },
  appState: (_state: string): void => undefined,
  remoteEntries: [] as SmokeEntry[],
  remoteGoals: [] as unknown[],
  writeError: null as null | string,
  readError: null as null | string,
  writes: [] as { table: string; id: string; kind: string }[],
  // The account keeps what was written, as the real one does. Reads never select user_id.
  change(table: string, apply: (rows: any[]) => any[]) {
    if (this.writeError) return;
    if (table === 'entries') this.remoteEntries = apply(this.remoteEntries);
    else this.remoteGoals = apply(this.remoteGoals);
  },
}));

vi.mock('react-native', () => ({ AppState: { addEventListener: (_: string, listener: (state: string) => void) => { mocks.appState = listener; return { remove: () => undefined }; } } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('@/components/services/notifications/LocalNotifications', () => ({
  notificationService: { scheduleGoalReminder: vi.fn(async () => undefined) },
}));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({ eq: () => ({ order: () => ({ range: async () => ({ data: table === 'entries' ? mocks.remoteEntries : mocks.remoteGoals, error: mocks.readError ? { message: mocks.readError } : null }) }) }) }),
      upsert: async (value: { id: string }) => {
        mocks.writes.push({ table, id: value.id, kind: 'upsert' });
        mocks.change(table, rows => [...rows.filter(row => row.id !== value.id), { ...value, user_id: undefined }]);
        return { error: mocks.writeError ? { message: mocks.writeError } : null };
      },
      update: (value: object) => {
        const where: Record<string, unknown> = {};
        const query = {
          eq: (column: string, wanted: unknown) => { where[column] = wanted; return query; },
          then: (done: (result: { error: null | { message: string } }) => void) => {
            mocks.writes.push({ table, id: String(where.id), kind: 'update' });
            mocks.change(table, rows => rows.map(row => (Object.entries(where).every(([k, v]) => row[k] === v) ? { ...row, ...value } : row)));
            done({ error: mocks.writeError ? { message: mocks.writeError } : null });
          },
        };
        return query;
      },
      delete: () => ({ eq: () => ({ eq: async (_field: string, id: string) => {
        mocks.writes.push({ table, id, kind: 'delete' });
        mocks.change(table, rows => rows.filter(row => row.id !== id));
        return { error: mocks.writeError ? { message: mocks.writeError } : null };
      } }) }),
    }),
  },
}));

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => { data.set(key, value); },
    multiGet: async (keys: string[]) => keys.map(key => [key, data.get(key) ?? null] as [string, string | null]),
  };
}

let tree: ReactTestRenderer | undefined;
let model: ReturnType<typeof useData>;
let rerender: (() => Promise<void>) | undefined;
let onRender: ((data: ReturnType<typeof useData>) => void) | undefined;

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
process.env.TZ = 'Asia/Seoul';

async function mount(entries: SmokeEntry[], user: null | { id: string } = null) {
  mocks.user = user;
  const initial = user
    ? { [accountDataKey(user.id)]: JSON.stringify({ entries, goals: [], pending: [] }) }
    : { '@SmokeTracker:entries': JSON.stringify(entries) };
  const store = memoryStore(initial);
  function Probe() { model = useData(); onRender?.(model); return null; }
  await act(async () => { tree = create(<DataProvider storage={store}><Probe /></DataProvider>); });
  rerender = async () => { await act(async () => { tree?.update(<DataProvider storage={store}><Probe /></DataProvider>); }); };
  return store;
}

beforeEach(() => { mocks.user = null; mocks.remoteEntries = []; mocks.remoteGoals = []; mocks.writeError = null; mocks.readError = null; mocks.writes = []; });
afterEach(async () => { onRender = undefined; if (tree) await act(async () => { tree?.unmount(); }); tree = undefined; rerender = undefined; vi.useRealTimers(); });

beforeAll(async () => { await i18n.init({ lng: 'ko', resources: { ko: { translation: ko } } }); });

describe('Phase 0 record regressions', () => {
  it('uses the local calendar day around midnight in Seoul', async () => {
    await mount([
      { id: 'previous', date: '2026-10-13T05:00:00.000Z', count: 1 }, // Oct 13 14:00 KST
      { id: 'today', date: '2026-10-13T15:30:00.000Z', count: 2 }, // Oct 14 00:30 KST
    ]);
    expect(model.getEntriesByDate(new Date(2026, 9, 14)).map(entry => entry.id)).toEqual(['today']);
  });

  it('returns a zero weekly summary for an empty record set', async () => {
    await mount([]);
    expect(model.getWeeklySummary()).toHaveLength(7);
    expect(model.getWeeklySummary().every(day => day.cigarettes === 0)).toBe(true);
  });

  it('does not award future smoke-free days as goal progress', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-14T03:00:00.000Z'));
    await mount([{ id: 'one', date: new Date().toISOString(), count: 1 }]);
    await act(async () => {
      await model.addGoal({ type: 'smoke_free_days', target: 7, currentValue: 0, title: 'Clean week', description: '', difficulty: 'easy', icon: '7' });
    });
    expect(model.goals[0].currentValue).toBeLessThanOrEqual(new Date().getDay());
  });

  it('completes a smoke-free streak when the app comes back on a later day without a new log', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-14T03:00:00.000Z'));
    await mount([]);
    await act(async () => {
      await model.addGoal({ type: 'streak', target: 2, currentValue: 0, title: 'Two days', description: '', difficulty: 'easy', icon: '2' });
    });
    vi.setSystemTime(new Date('2026-10-15T03:00:00.000Z'));
    await act(async () => { mocks.appState('active'); });
    expect(model.goals[0]).toMatchObject({ currentValue: 1, status: 'active' });
    vi.setSystemTime(new Date('2026-10-16T03:00:00.000Z'));
    await act(async () => { mocks.appState('active'); });
    expect(model.goals[0]).toMatchObject({ currentValue: 2, status: 'completed' });
  });

  it('asks the account for logs of another device before it completes a streak on a new day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-14T03:00:00.000Z'));
    await mount([], { id: 'account-a' });
    await act(async () => {
      await model.addGoal({ type: 'streak', target: 1, currentValue: 0, title: 'One day', description: '', difficulty: 'easy', icon: '1' });
    });
    mocks.remoteEntries = [{ id: 'other-phone', date: '2026-10-14T09:00:00.000Z', count: 1 }];
    vi.setSystemTime(new Date('2026-10-15T03:00:00.000Z'));
    await act(async () => { mocks.appState('active'); });
    expect(model.entries.map(e => e.id)).toEqual(['other-phone']);
    expect(model.goals[0]).toMatchObject({ currentValue: 0, status: 'active' });
  });

  it('keeps an offline local entry when a remote query returns empty', async () => {
    const local = { id: 'offline', date: '2026-10-14T10:00:00.000Z', count: 2 };
    const store = await mount([local], { id: 'account-a' });
    expect(model.entries).toEqual([local]);
    expect(JSON.parse(store.data.get(accountDataKey('account-a')) ?? '{}').entries).toEqual([local]);
  });

  it('does not silently replace a conflicting local entry', async () => {
    const local = { id: 'same', date: '2026-10-14T10:00:00.000Z', count: 2 };
    mocks.remoteEntries = [{ ...local, count: 1 }];
    await mount([local], { id: 'account-a' });
    expect(model.entries.find(entry => entry.id === 'same')?.count).toBe(2);
    expect(model.conflicts.map(item => item.id)).toEqual(['same']);
  });

  it('keeps local records and displays a remote read failure', async () => {
    const local = { id: 'offline', date: '2026-10-14T10:00:00.000Z', count: 2 };
    mocks.readError = 'network unavailable';
    await mount([local], { id: 'account-a' });
    expect(model.entries).toEqual([local]);
    expect(model.syncError).toContain('network unavailable');
    expect(model.syncRetryable).toBe(true);
  });

  it('shows the upload error without a gap while retries keep failing, and clears it once one works', async () => {
    await mount([], { id: 'account-a' });
    mocks.writeError = 'offline';
    await act(async () => { await model.addEntry(1); });
    const seen: (string | null)[] = [];
    onRender = data => seen.push(data.syncError);
    await act(async () => { await model.retrySync(); });
    expect(seen).not.toContain(null);
    expect(model.syncRetryable).toBe(true);
    mocks.writeError = null;
    await act(async () => { await model.retrySync(); });
    expect(model.syncError).toBeNull();
    expect(model.syncRetryable).toBe(false);
  });

  it('joins a retry that is already running', async () => {
    await mount([], { id: 'account-a' });
    mocks.writeError = 'offline';
    await act(async () => { await model.addEntry(1); });
    mocks.writes = [];
    await act(async () => { await Promise.all([model.retrySync(), model.retrySync()]); });
    expect(mocks.writes).toHaveLength(1);
    await act(async () => { await model.retrySync(); });
    expect(mocks.writes).toHaveLength(2);
  });

  it('keeps failed writes pending and retries with the same ID', async () => {
    await mount([], { id: 'account-a' });
    mocks.writeError = 'offline';
    await act(async () => { await model.addEntry(1); });
    const id = model.entries[0].id;
    expect(model.syncError).toBeTruthy();
    expect(mocks.writes).toEqual([{ table: 'entries', id, kind: 'upsert' }]);
    mocks.writeError = null;
    await act(async () => { await model.retrySync(); });
    expect(mocks.writes.at(-1)).toEqual({ table: 'entries', id, kind: 'upsert' });
    expect(mocks.writes).toHaveLength(2);
  });

  describe('changing a log', () => {
    const log = { id: 'log', date: '2026-10-14T10:00:00.000Z', count: 2 };
    const edit = (count: number) => act(async () => { await model.updateEntry('log', { date: log.date, count, notes: undefined }); });
    const onAccount = () => mocks.remoteEntries.map(entry => entry.count);

    it('sends the change, once', async () => {
      mocks.remoteEntries = [log];
      await mount([log], { id: 'account-a' });
      await edit(3);
      expect(model.entries.map(entry => entry.count)).toEqual([3]);
      expect(onAccount()).toEqual([3]);
      await edit(3);
      expect(mocks.writes).toHaveLength(1);
      expect(model.conflicts).toEqual([]);
    });

    it('asks instead of overwriting what another device changed or deleted meanwhile', async () => {
      mocks.remoteEntries = [log];
      await mount([log], { id: 'account-a' });
      mocks.remoteEntries = [{ ...log, count: 9 }];
      await edit(3);
      expect(onAccount()).toEqual([9]);
      expect(model.conflicts.map(item => item.id)).toEqual(['log']);
      mocks.remoteEntries = [];
      await edit(4);
      expect(onAccount()).toEqual([]);
      expect(model.conflicts.map(item => item.id)).toEqual(['log']);
    });

    it('keeps a change made offline and compares it first when back online', async () => {
      mocks.remoteEntries = [log];
      await mount([log], { id: 'account-a' });
      mocks.readError = mocks.writeError = 'offline';
      await edit(3);
      expect(model.entries.map(entry => entry.count)).toEqual([3]);
      mocks.readError = mocks.writeError = null;
      await act(async () => { await model.retrySync(); });
      expect(onAccount()).toEqual([3]);
    });

    it('sends a new log changed before its first upload', async () => {
      await mount([], { id: 'account-a' });
      mocks.readError = mocks.writeError = 'offline';
      await act(async () => { await model.addEntry(2, undefined, { id: 'log', date: log.date }); });
      await edit(5);
      mocks.readError = mocks.writeError = null;
      await act(async () => { await model.retrySync(); });
      expect(onAccount()).toEqual([5]);
      expect(model.conflicts).toEqual([]);
    });

    it('fails when the log is gone', async () => {
      await mount([log]);
      await expect(model.updateEntry('other', { date: log.date, count: 1, notes: undefined })).rejects.toThrow('Log not found');
      expect(model.syncError).toBeNull();
    });
  });

  it('keeps two rapid records instead of replacing the first one', async () => {
    await mount([], { id: 'account-a' });
    await act(async () => { await Promise.all([model.addEntry(1), model.addEntry(2)]); });
    expect(model.entries.map(entry => entry.count).sort()).toEqual([1, 2]);
  });

  it('does not show one account’s local records in another account', async () => {
    const local = { id: 'a', date: '2026-10-14T10:00:00.000Z', count: 2 };
    await mount([local], { id: 'account-a' });
    mocks.user = { id: 'account-b' };
    await rerender?.();
    expect(model.entries).toEqual([]);
    mocks.user = { id: 'account-a' };
    await rerender?.();
    expect(model.entries).toEqual([local]);
  });

  it('writes an entry once when the same id is added twice, and keeps the given date', async () => {
    await mount([], { id: 'account-a' });
    const date = '2026-10-13T03:00:00.000Z';
    await act(async () => { await Promise.all([model.addEntry(2, 'n', { id: 'cand-1', date }), model.addEntry(2, 'n', { id: 'cand-1', date })]); });
    expect(model.entries).toEqual([{ id: 'cand-1', date, count: 2, notes: 'n' }]);
    expect(mocks.writes.filter(w => w.id === 'cand-1')).toHaveLength(1);
    expect(model.getEntriesByDate(new Date(date)).length).toBe(1);
  });

  it('never renders the previous account’s numbers right after a switch', async () => {
    const now = new Date().toISOString();
    await mount([{ id: 'a', date: now, count: 3 }], { id: 'account-a' });
    expect(model.getEntriesByDate(new Date()).length).toBe(1);
    const seen: number[] = [];
    onRender = data => {
      seen.push(data.getEntriesByDate(new Date()).length + data.getWeeklySummary().reduce((sum, d) => sum + d.cigarettes, 0) + data.getActiveGoals().length);
    };
    mocks.user = { id: 'account-b' };
    await rerender?.();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every(n => n === 0)).toBe(true);
  });

  it('blocks writes instead of reusing another account after a failed load', async () => {
    const local = { id: 'a', date: '2026-10-14T10:00:00.000Z', count: 2 };
    const store = await mount([local], { id: 'account-a' });
    store.data.set(accountDataKey('account-b'), '{corrupted');
    mocks.user = { id: 'account-b' };
    await rerender?.();
    expect(model.syncError).toContain('기기에 저장된 기록을 읽지 못했어요');
    expect(model.syncRetryable).toBe(false); // retrying would empty the screen again every time
    let failure: unknown;
    await act(async () => { await model.addEntry(1).catch(error => { failure = error; }); });
    expect(failure).toBeInstanceOf(Error);
    expect(store.data.get(accountDataKey('account-b'))).toBe('{corrupted');
    expect(mocks.writes).toEqual([]);
  });

  it('blocks writes when account JSON is valid but its record shape is damaged', async () => {
    const store = await mount([], { id: 'account-a' });
    const damaged = JSON.stringify({ entries: {}, goals: [], pending: [] });
    store.data.set(accountDataKey('account-b'), damaged);
    mocks.user = { id: 'account-b' };
    await rerender?.();
    expect(model.syncError).toContain('기기에 저장된 기록을 읽지 못했어요');
    let failure: unknown;
    await act(async () => { await model.addEntry(1).catch(error => { failure = error; }); });
    expect(failure).toBeInstanceOf(Error);
    expect(store.data.get(accountDataKey('account-b'))).toBe(damaged);
    expect(mocks.writes).toEqual([]);
  });

  it('preserves legacy keys until the user explicitly imports them', async () => {
    const local = { id: 'legacy', date: '2026-10-14T10:00:00.000Z', count: 2 };
    const store = await mount([local]);
    mocks.user = { id: 'account-a' };
    await rerender?.();
    expect(model.entries).toEqual([]);
    expect(model.legacyDataAvailable).toBe(true);
    await act(async () => { await model.importLegacyData(); });
    expect(model.entries).toEqual([local]);
    expect(JSON.parse(store.data.get('@SmokeTracker:entries') ?? '[]')).toEqual([local]);
  });
});

// S3 characterization: pins today's goal and import behaviour so the DataContext split cannot change it.
describe('goal and import behaviour (characterization)', () => {
  const NOW = new Date('2026-10-14T03:00:00.000Z'); // Wed Oct 14 12:00 KST
  const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86400000).toISOString();
  const goal = (over: Partial<Goal>): Goal => ({ id: 'g', type: 'milestone', target: 3, startDate: daysAgo(3), status: 'active', currentValue: 0, title: 'Custom', description: '', difficulty: 'easy', icon: 'x', ...over });
  const reminder = async () => (await import('@/components/services/notifications/LocalNotifications')).notificationService.scheduleGoalReminder as unknown as ReturnType<typeof vi.fn>;

  async function mountAccount(entries: SmokeEntry[], goals: Goal[], extra: Record<string, string> = {}) {
    mocks.user = { id: 'acc' };
    const store = memoryStore({ [accountDataKey('acc')]: JSON.stringify({ entries, goals, pending: [] }), ...extra });
    function Probe() { model = useData(); return null; }
    await act(async () => { tree = create(<DataProvider storage={store}><Probe /></DataProvider>); });
    await act(async () => { await new Promise(r => setTimeout(r, 0)); });
    return store;
  }
  const stored = (store: ReturnType<typeof memoryStore>) => JSON.parse(store.data.get(accountDataKey('acc')) ?? '{}');

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    (await reminder()).mockClear();
  });

  it('defaults a zero reduction target to half the weekly average (min 1) and sends no notification', async () => {
    await mountAccount([{ id: 'e', date: NOW.toISOString(), count: 14 }], []);
    await act(async () => { await model.addGoal({ type: 'reduction', target: 0, currentValue: 0, title: 'Less', description: 'd', difficulty: 'easy', icon: 'i' }); });
    expect(model.goals).toHaveLength(1);
    expect(model.goals[0]).toMatchObject({ target: 1, status: 'active', currentValue: 0 });
    expect(mocks.writes.filter(w => w.table === 'goals').map(w => w.kind)).toContain('upsert');
    expect(await reminder()).not.toHaveBeenCalled();
  });

  it('auto-completes a goal when an update reaches the target', async () => {
    await mountAccount([], [goal({ id: 'm', title: 'Cut in half' })]);
    await act(async () => { await model.updateGoal('m', { currentValue: 3 }); });
    expect(model.goals[0].status).toBe('completed');
    expect(model.goals[0].completedAt).toBe(NOW.toISOString());
  });

  it('recomputes only changed automatic goals, skips manual ones, and never auto-completes reduction', async () => {
    const goals = [
      goal({ id: 'streak', type: 'streak', target: 2, title: 'Streak' }),
      goal({ id: 'manual', type: 'milestone', target: 3, title: 'Cut in half', currentValue: 1 }),
      goal({ id: 'reduce', type: 'reduction', target: 5, title: 'Reduce' }),
      goal({ id: 'same', type: 'smoke_free_days', target: 7, title: 'Same', startDate: NOW.toISOString() }),
    ];
    mocks.remoteGoals = goals.map(g => goalToRemote(g, 'account-a'));
    const store = await mountAccount([], goals);
    expect(model.conflicts).toEqual([]);
    const byId = Object.fromEntries(model.goals.map(g => [g.id, g]));
    expect(byId.streak).toMatchObject({ currentValue: 3, status: 'completed', completedAt: NOW.toISOString() });
    expect(byId.manual).toMatchObject({ currentValue: 1, status: 'active' });
    expect(byId.reduce).toMatchObject({ currentValue: 5, status: 'active' });
    expect(byId.same).toMatchObject({ currentValue: 0, status: 'active' });
    // The streak is written twice: its progress at once, its completion after the sync.
    expect(mocks.writes.filter(w => w.table === 'goals').map(w => w.id).sort()).toEqual(['reduce', 'streak', 'streak']);
    expect(stored(store).goals.find((g: Goal) => g.id === 'streak').status).toBe('completed');
    expect((await reminder()).mock.calls.map(c => c[0])).toEqual(['Streak']);
  });

  it('does not complete a streak that a log of another device has broken', async () => {
    mocks.remoteEntries = [{ id: 'other-phone', date: daysAgo(1), count: 1 }];
    await mountAccount([], [goal({ type: 'streak', target: 2 })]);
    expect(model.entries).toHaveLength(1);
    expect(model.goals[0]).toMatchObject({ status: 'active', currentValue: 0 });
    expect(await reminder()).not.toHaveBeenCalled();
  });

  it('completes a streak only once the logs of the account could be read', async () => {
    mocks.readError = 'offline';
    await mountAccount([], [goal({ type: 'streak', target: 2 })]);
    expect(model.goals[0]).toMatchObject({ status: 'active', currentValue: 3 });
    expect(await reminder()).not.toHaveBeenCalled();
    mocks.readError = null;
    await act(async () => { await model.retrySync(); });
    expect(model.goals[0].status).toBe('completed');
    expect(await reminder()).toHaveBeenCalledTimes(1);
  });

  it('completes a streak without an account right away', async () => {
    const store = memoryStore({ '@SmokeTracker:goals': JSON.stringify([goal({ type: 'streak', target: 2 })]) });
    function Probe() { model = useData(); return null; }
    await act(async () => { tree = create(<DataProvider storage={store}><Probe /></DataProvider>); });
    await act(async () => { await new Promise(r => setTimeout(r, 0)); });
    expect(model.goals[0].status).toBe('completed');
  });

  it('announces a reached goal in the language of the app, not the one it was added in', async () => {
    await mountAccount([], [goal({ type: 'streak', target: 2, title: '7-Day Streak', redMeanTitle: 'SEVEN DAY BATTLE' })]);
    const title = ko.goals.templates.week_streak.title;
    expect(await reminder()).toHaveBeenCalledWith(title, ko.notifications.goalReached.replace('{{title}}', title));
  });

  it('does not write when progress is unchanged', async () => {
    await mountAccount([], [goal({ id: 'same', type: 'smoke_free_days', target: 7, startDate: NOW.toISOString() })]);
    expect(mocks.writes).toEqual([]);
  });

  it('queues the expected remote mutations for goal edits', async () => {
    const both = [goal({ id: 'a', title: 'Cut in half' }), goal({ id: 'b', title: 'Cut in half' })];
    mocks.remoteGoals = both.map(g => ({ id: g.id, user_id: 'acc', type: g.type, target: g.target, start_date: g.startDate, status: g.status, current_value: g.currentValue, title: g.title, description: g.description, difficulty: g.difficulty, icon: g.icon, completed_at: null }));
    await mountAccount([], both);
    expect(model.syncError).toBeNull();
    await act(async () => { await model.updateGoal('a', { currentValue: 2 }); });
    await act(async () => { await model.completeGoal('a'); });
    await act(async () => { await model.removeGoal('b'); });
    expect(mocks.writes).toEqual([
      { table: 'goals', id: 'a', kind: 'upsert' },
      { table: 'goals', id: 'a', kind: 'upsert' },
      { table: 'goals', id: 'b', kind: 'delete' },
    ]);
    expect(model.goals).toEqual([expect.objectContaining({ id: 'a', currentValue: 2, status: 'completed', completedAt: NOW.toISOString() })]);
  });

  it('imports legacy records without duplicates, marks the import, and keeps the legacy keys', async () => {
    const shared = { id: 'shared', date: daysAgo(1), count: 1 };
    const extra = { id: 'extra', date: daysAgo(2), count: 2 };
    const legacyGoal = goal({ id: 'lg', title: 'Cut in half' });
    const legacy = { '@SmokeTracker:entries': JSON.stringify([shared, extra]), '@SmokeTracker:goals': JSON.stringify([legacyGoal]) };
    const store = await mountAccount([shared], [], legacy);
    expect(model.legacyDataAvailable).toBe(true);
    await act(async () => { await model.importLegacyData(); });
    expect(model.entries.map(e => e.id)).toEqual(['shared', 'extra']);
    expect(model.goals.map(g => g.id)).toEqual(['lg']);
    expect(stored(store).legacyImported).toBe(true);
    expect(store.data.get('@SmokeTracker:entries')).toBe(legacy['@SmokeTracker:entries']);
    expect(mocks.writes.map(w => `${w.table}:${w.id}`).sort()).toEqual(['entries:extra', 'goals:lg']);
    expect(model.legacyDataAvailable).toBe(false);
  });

  it('keeps the same stored state and remote writes across a full scenario', async () => {
    let seq = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => (seq += 1) / 100);
    const store = await mountAccount([], [], { '@SmokeTracker:entries': JSON.stringify([{ id: 'old', date: daysAgo(5), count: 4 }]) });
    await act(async () => { await model.addEntry(2, 'n'); });
    await act(async () => { await model.addGoal({ type: 'streak', target: 1, currentValue: 0, title: 'S', description: '', difficulty: 'easy', icon: 'i' }); });
    await act(async () => { await model.addGoal({ type: 'milestone', target: 2, currentValue: 0, title: 'Cut in half', description: '', difficulty: 'easy', icon: 'i' }); });
    const manual = model.goals.find(g => g.title === 'Cut in half')!;
    await act(async () => { await model.updateGoal(manual.id, { currentValue: 2 }); });
    await act(async () => { await model.addEntry(1); });
    await act(async () => { await model.removeEntry(model.entries[0].id); });
    await act(async () => { await model.importLegacyData(); });
    expect({ stored: stored(store), writes: mocks.writes }).toMatchSnapshot();
    vi.restoreAllMocks();
  });
});
