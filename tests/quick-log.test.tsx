import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { DataProvider, useData } from '../components/contexts/DataContext';
import { useQuickLog } from '../components/home/useQuickLog';
import { accountDataKey } from '../lib/syncPolicy';

const mocks = vi.hoisted(() => ({
  user: null as null | { id: string },
  remote: new Map<string, unknown>(),
  writes: [] as string[],
  offline: false,
  failDelete: false,
  hold: null as null | Promise<void>,
}));

vi.mock('react-native', () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('@/components/services/notifications/LocalNotifications', () => ({ notificationService: { scheduleGoalReminder: vi.fn(async () => undefined) } }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({ eq: () => ({ order: () => ({ range: async () => ({ data: table === 'entries' ? [...mocks.remote.values()] : [], error: null }) }) }) }),
      upsert: async (row: { id: string; date: string; count: number; notes: string | null }) => {
        // Logging also saves the goal's progress; only entry writes matter here.
        if (table !== 'entries') return { error: null };
        mocks.writes.push('upsert');
        if (mocks.hold) await mocks.hold;
        if (mocks.offline) return { error: { message: 'offline' } };
        mocks.remote.set(row.id, row);
        return { error: null };
      },
      delete: () => ({ eq: () => ({ eq: async (_f: string, id: string) => {
        expect(table).toBe('entries');
        mocks.writes.push('delete');
        if (mocks.offline || mocks.failDelete) return { error: { message: 'offline' } };
        mocks.remote.delete(id);
        return { error: null };
      } }) }),
    }),
  },
}));

const LIMIT = { id: 'g', type: 'reduction', target: 3, currentValue: 0, title: 'limit', description: '', difficulty: 'medium', icon: '', status: 'active', startDate: '2026-01-01T00:00:00.000Z' };
const disk = new Map<string, string>();
const store = {
  getItem: async (k: string) => disk.get(k) ?? null,
  setItem: async (k: string, v: string) => { disk.set(k, v); },
  multiGet: async (keys: string[]) => keys.map(k => [k, disk.get(k) ?? null] as [string, string | null]),
};
const saved = (id: string) => JSON.parse(disk.get(accountDataKey(id))!) as { entries: unknown[]; pending: { kind: string; table: string }[] };
const queued = (id: string) => saved(id).pending.filter(p => p.table === 'entries').map(p => p.kind);

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer | undefined;
let quick: ReturnType<typeof useQuickLog>;
let data: ReturnType<typeof useData>;
function Probe() { data = useData(); quick = useQuickLog(); return null; }
const app = () => <DataProvider storage={store}><Probe /></DataProvider>;

beforeEach(async () => {
  Object.assign(mocks, { user: { id: 'A' }, writes: [], offline: false, failDelete: false, hold: null });
  mocks.remote.clear();
  disk.clear();
  disk.set(accountDataKey('A'), JSON.stringify({ entries: [], goals: [LIMIT], pending: [] }));
  disk.set(accountDataKey('B'), JSON.stringify({ entries: [], goals: [], pending: [] }));
  await act(async () => { tree = create(app()); });
});
afterEach(async () => { await act(async () => { tree?.unmount(); }); });

describe('one-tap log', () => {
  it('logs one cigarette and undo restores the entries, the queue and the goal', async () => {
    const before = data.getGoalProgress(data.getActiveGoals()[0]);
    await act(async () => { await quick.log(); });
    expect(data.entries.map(e => e.count)).toEqual([1]);
    expect(quick.logged).toBe(1);
    expect(data.getGoalProgress(data.getActiveGoals()[0])).not.toEqual(before);
    await act(async () => { await quick.undo(); });
    expect(data.entries).toEqual([]);
    expect(quick.logged).toBe(0);
    expect(data.getGoalProgress(data.getActiveGoals()[0])).toEqual(before);
    expect(queued('A')).toEqual([]);
    expect(mocks.remote.size).toBe(0);
  });

  it('writes once when tapped twice before a render', async () => {
    await act(async () => { await Promise.all([quick.log(), quick.log()]); });
    expect(data.entries).toHaveLength(1);
  });

  it('offers undo while the upload is still running, and the delete follows the upsert', async () => {
    let release!: () => void;
    mocks.hold = new Promise<void>(r => { release = r; });
    let logging!: Promise<void>;
    await act(async () => { logging = quick.log(); });
    expect(quick.busy).toBe(false);
    expect(quick.logged).toBe(1);
    let undoing!: Promise<void>;
    await act(async () => { undoing = quick.undo(); });
    expect(data.entries).toEqual([]);
    await act(async () => { release(); await logging; await undoing; });
    expect(mocks.writes).toEqual(['upsert', 'delete']);
    expect(mocks.remote.size).toBe(0);
  });

  it('leaves a single queued delete offline', async () => {
    mocks.offline = true;
    await act(async () => { await quick.log(); });
    await act(async () => { await quick.undo(); });
    expect(saved('A').entries).toEqual([]);
    expect(queued('A')).toEqual(['delete']);
  });

  it('does not bring the entry back when the delete fails and sync runs again', async () => {
    await act(async () => { await quick.log(); });
    mocks.failDelete = true;
    await act(async () => { await quick.undo(); });
    expect(mocks.remote.size).toBe(1);
    await act(async () => { await data.retrySync(); });
    expect(data.entries).toEqual([]);
    mocks.failDelete = false;
    await act(async () => { await data.retrySync(); });
    expect(mocks.remote.size).toBe(0);
  });

  it('drops undo when the account changes and never touches the new account', async () => {
    await act(async () => { await quick.log(); });
    const stale = quick.undo;
    mocks.user = { id: 'B' };
    await act(async () => { tree!.update(app()); });
    expect(quick.logged).toBe(0);
    await act(async () => { await stale(); });
    expect(saved('B').pending).toEqual([]);
    expect(saved('A').entries).toHaveLength(1);
  });
});
