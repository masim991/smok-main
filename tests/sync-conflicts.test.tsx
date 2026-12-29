import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import i18n from 'i18next';
import ko from '../locales/ko.json';
import { DataProvider, useData, type Goal, type SmokeEntry } from '../components/contexts/DataContext';
import { goalToRemote } from '../lib/remoteRecords';
import { accountDataKey } from '../lib/syncPolicy';

const mocks = vi.hoisted(() => ({
  user: null as null | { id: string },
  entries: [] as unknown[],
  goals: [] as unknown[],
  writeError: null as null | string,
  hold: null as null | Promise<void>,
  holdRead: null as null | Promise<void>,
  writes: [] as { table: string; id: string; kind: string; count?: number }[],
}));
vi.mock('react-native', () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('@/components/services/notifications/LocalNotifications', () => ({ notificationService: { scheduleGoalReminder: vi.fn(async () => undefined) } }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: 'entries' | 'goals') => ({
      select: () => ({ eq: () => ({ order: () => ({ range: async () => { const data = mocks[table]; await mocks.holdRead; return { data, error: null }; } }) }) }),
      upsert: async (value: { id: string; count?: number }) => {
        mocks.writes.push({ table, id: value.id, kind: 'upsert', count: value.count });
        const error = mocks.writeError ? { message: mocks.writeError } : null;
        await mocks.hold;
        return { error };
      },
      update: (value: object) => {
        const where: Record<string, unknown> = {};
        const query = {
          eq: (column: string, wanted: unknown) => { where[column] = wanted; return query; },
          then: (done: (result: { error: null }) => void) => {
            mocks.writes.push({ table, id: String(where.id), kind: 'update' });
            mocks[table] = (mocks[table] as Record<string, unknown>[]).map(row => (Object.entries(where).every(([k, v]) => row[k] === v) ? { ...row, ...value } : row));
            done({ error: null });
          },
        };
        return query;
      },
      delete: () => ({ eq: () => ({ eq: async (_: string, id: string) => { mocks.writes.push({ table, id, kind: 'delete' }); return { error: null }; } }) }),
    }),
  },
}));

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeAll(async () => { await i18n.init({ lng: 'ko', resources: { ko: { translation: ko } } }); });

const A = { id: 'account-a' };
const entry: SmokeEntry = { id: 'e', date: '2026-10-14T10:00:00.000Z', count: 2 };
const goal: Goal = { id: 'g', type: 'streak', target: 30, startDate: '2026-10-01T00:00:00.000Z', status: 'active', currentValue: 0, title: 'G', description: '', difficulty: 'easy', icon: 'x' };

let tree: ReactTestRenderer | undefined;
let model: ReturnType<typeof useData>;
let data: Map<string, string>;
let failWrites = false;
let failReads = false;
let store: any;
function Probe() { model = useData(); return null; }
const element = () => <DataProvider storage={store}><Probe /></DataProvider>;
const load = async () => { await act(async () => { tree = create(element()); }); };
const unload = async () => { if (tree) await act(async () => { tree?.unmount(); }); tree = undefined; };
const saved = (id = A.id) => JSON.parse(data.get(accountDataKey(id)) ?? '{}');
async function start(local: { entries?: SmokeEntry[]; goals?: Goal[]; pending?: unknown[] }) {
  mocks.user = A;
  data = new Map([[accountDataKey(A.id), JSON.stringify({ entries: [], goals: [], pending: [], ...local })]]);
  await load();
}

beforeEach(() => {
  Object.assign(mocks, { user: null, entries: [], goals: [], writeError: null, hold: null, holdRead: null, writes: [] });
  failReads = false;
  failWrites = false;
  store = {
    getItem: async (key: string) => { if (failReads) throw new Error('unreadable'); return data.get(key) ?? null; },
    setItem: async (key: string, value: string) => { if (failWrites) throw new Error('disk full'); data.set(key, value); },
    multiGet: async (keys: string[]) => keys.map(key => [key, data.get(key) ?? null]),
  };
});
afterEach(unload);

describe('sync conflicts', () => {
  it('does not bring back a goal deleted elsewhere when progress is recomputed after a restart', async () => {
    await start({ goals: [goal] });
    await unload();
    await load();
    await act(async () => { await model.updateGoal('g', { target: 20 }); });
    await act(async () => { await model.retrySync(); });
    // An update of a missing row changes nothing; an upsert would create it again.
    expect(mocks.writes.filter(w => w.kind === 'upsert')).toEqual([]);
    expect(model.conflicts.map(c => c.id)).toEqual(['g']);
  });

  it('keeps this device: uploads once and clears the conflict', async () => {
    mocks.entries = [{ ...entry, count: 1 }];
    await start({ entries: [entry] });
    expect(model.conflicts).toMatchObject([{ table: 'entries', id: 'e', local: { count: 2 }, server: { count: 1 } }]);
    await act(async () => { await model.resolveConflicts(model.conflicts, 'device'); });
    expect(mocks.writes).toEqual([{ table: 'entries', id: 'e', kind: 'upsert', count: 2 }]);
    expect(model.conflicts).toEqual([]);
    expect(model.syncError).toBeNull();
    expect(saved()).toMatchObject({ pending: [], conflicts: [] });
  });

  it('sends an offline edit after reconnecting instead of calling it a conflict', async () => {
    const ended: Goal = { ...goal, status: 'completed' };
    mocks.goals = [goalToRemote(ended, A.id)];
    await start({ goals: [ended] });
    mocks.writeError = 'offline';
    await act(async () => { await model.updateGoal('g', { target: 20 }); });
    await act(async () => { await model.updateGoal('g', { target: 10 }); });
    mocks.writeError = null;
    await act(async () => { await model.retrySync(); });
    expect(model.conflicts).toEqual([]);
    expect(saved().pending).toEqual([]);
  });

  it('still asks when another device changed the same goal meanwhile', async () => {
    const ended: Goal = { ...goal, status: 'completed' };
    mocks.goals = [goalToRemote(ended, A.id)];
    await start({ goals: [ended] });
    mocks.writeError = 'offline';
    await act(async () => { await model.updateGoal('g', { target: 20 }); });
    mocks.writeError = null;
    mocks.goals = [goalToRemote({ ...ended, target: 15 }, A.id)];
    await act(async () => { await model.retrySync(); });
    expect(model.conflicts.map(c => c.id)).toEqual(['g']);
  });

  it.each([false, true])('does not push an old offline edit over another device when something else is logged (restart: %s)', async restart => {
    const ended: Goal = { ...goal, status: 'completed' };
    mocks.goals = [goalToRemote(ended, A.id)];
    await start({ goals: [ended] });
    mocks.writeError = 'offline';
    await act(async () => { await model.updateGoal('g', { target: 20 }); });
    mocks.writeError = null;
    mocks.goals = [goalToRemote({ ...ended, target: 15 }, A.id)];
    mocks.writes = [];
    if (restart) { await unload(); await load(); }
    await act(async () => { await model.addEntry(1); });
    expect(mocks.writes.map(w => w.table)).toEqual(['entries']);
    expect(model.conflicts.map(c => c.id)).toEqual(['g']);
  });

  it('does not call two of the user\'s own edits a conflict when only the second upload fails', async () => {
    const ended: Goal = { ...goal, status: 'completed' };
    mocks.goals = [goalToRemote(ended, A.id)];
    await start({ goals: [ended] });
    let release!: () => void;
    mocks.hold = new Promise<void>(r => { release = r; });
    let first!: Promise<unknown>; let second!: Promise<unknown>;
    await act(async () => { first = model.updateGoal('g', { target: 20 }); });
    mocks.writeError = 'offline';
    await act(async () => { second = model.updateGoal('g', { target: 10 }); });
    await act(async () => { release(); await first; await second; });
    mocks.goals = [goalToRemote({ ...ended, target: 20 }, A.id)];
    await act(async () => { await model.retrySync(); });
    expect(model.conflicts).toEqual([]);
    expect(saved().pending).toHaveLength(1);
  });

  it('ignores an account copy read before a log was added or deleted during the sync', async () => {
    mocks.entries = [entry];
    await start({ entries: [entry] });
    let release!: () => void;
    mocks.holdRead = new Promise<void>(r => { release = r; });
    let syncing!: Promise<void>;
    await act(async () => { syncing = model.retrySync(); });
    await act(async () => { await model.addEntry(3); await model.removeEntry('e'); });
    await act(async () => { release(); await syncing; });
    expect(model.entries.map(e => e.count)).toEqual([3]);
    expect(model.conflicts).toEqual([]);
  });

  const nearlyDone: Goal = { ...goal, target: 2, startDate: new Date(Date.now() - 5 * 86400000).toISOString() };

  it('completes a goal on the account when it is still the same goal there', async () => {
    mocks.goals = [goalToRemote(nearlyDone, A.id)];
    await start({ goals: [nearlyDone] });
    expect(model.goals[0].status).toBe('completed');
    expect(mocks.goals).toMatchObject([{ status: 'completed' }]);
    expect(model.conflicts).toEqual([]);
  });

  it('does not complete a goal on the account after another device changed its target', async () => {
    mocks.goals = [goalToRemote({ ...nearlyDone, target: 30 }, A.id)];
    await start({ goals: [nearlyDone] });
    await act(async () => { await model.retrySync(); });
    expect(mocks.goals).toMatchObject([{ target: 30, status: 'active' }]);
    expect(model.conflicts.map(c => c.id)).toEqual(['g']);
  });

  it('asks instead of bringing back a goal deleted elsewhere while it was edited offline', async () => {
    const ended: Goal = { ...goal, status: 'completed' };
    mocks.goals = [goalToRemote(ended, A.id)];
    await start({ goals: [ended] });
    mocks.writeError = 'offline';
    await act(async () => { await model.updateGoal('g', { target: 20 }); });
    mocks.writeError = null;
    mocks.goals = [];
    mocks.writes = [];
    await unload();
    await load();
    expect(mocks.writes).toEqual([]);
    expect(model.conflicts).toMatchObject([{ id: 'g', local: { target: 20 }, server: null }]);
    await act(async () => { await model.resolveConflicts(model.conflicts, 'device'); });
    expect(mocks.writes).toMatchObject([{ id: 'g', kind: 'upsert' }]);
  });

  it.each([['deleted', []], ['changed', [15]]])('asks before an online edit of a goal another device has just %s', async (_, targets) => {
    const ended: Goal = { ...goal, status: 'completed' };
    mocks.goals = [goalToRemote(ended, A.id)];
    await start({ goals: [ended] });
    mocks.goals = targets.map(target => goalToRemote({ ...ended, target }, A.id));
    await act(async () => { await model.updateGoal('g', { target: 20 }); });
    expect(mocks.writes).toEqual([]);
    expect(model.conflicts.map(c => c.id)).toEqual(['g']);
  });

  it('uploads a new goal that was made and edited offline without asking', async () => {
    await start({});
    mocks.writeError = 'offline';
    await act(async () => { await model.addGoal({ type: 'streak', target: 30, startDate: goal.startDate, status: 'active', currentValue: 0, title: 'N', description: '', difficulty: 'easy', icon: 'x' } as any); });
    const id = model.goals[0].id;
    await act(async () => { await model.updateGoal(id, { target: 20 }); });
    mocks.writeError = null;
    mocks.writes = [];
    await act(async () => { await model.retrySync(); });
    expect(mocks.writes).toMatchObject([{ id, kind: 'upsert' }]);
    expect(model.conflicts).toEqual([]);
  });

  it('takes over the completion the account already has, and does not ask', async () => {
    mocks.goals = [goalToRemote({ ...nearlyDone, status: 'completed', currentValue: 2, completedAt: '2026-12-01T00:00:00.000Z' }, A.id)];
    await start({ goals: [nearlyDone] });
    await act(async () => { await model.retrySync(); });
    expect(model.conflicts).toEqual([]);
    expect(mocks.goals).toMatchObject([{ completed_at: '2026-12-01T00:00:00.000Z' }]);
    expect(model.goals).toMatchObject([{ currentValue: 2, status: 'completed' }]);
    expect(Date.parse(model.goals[0].completedAt!)).toBe(Date.parse('2026-12-01T00:00:00.000Z'));
    expect(saved().pending).toEqual([]);
  });

  it('reads the device again on retry after a failed load', async () => {
    failReads = true;
    await start({ entries: [entry] });
    expect(model.ready).toBe(false);
    failReads = false;
    mocks.entries = [entry];
    await act(async () => { await model.retrySync(); });
    expect(model.ready).toBe(true);
    expect(model.entries).toEqual([entry]);
    expect(model.syncError).toBeNull();
  });

  it('keeps the choice pending when the upload fails and asks again only if the account has changed', async () => {
    mocks.entries = [{ ...entry, count: 1 }];
    await start({ entries: [entry] });
    mocks.writeError = 'offline';
    await act(async () => { await model.resolveConflicts(model.conflicts, 'device'); });
    expect(saved().pending).toHaveLength(1);
    expect(model.syncError).toContain('offline');
    await act(async () => { await model.retrySync(); });
    expect(model.conflicts).toEqual([]);
    mocks.entries = [{ ...entry, count: 9 }];
    await act(async () => { await model.retrySync(); });
    expect(model.conflicts).toHaveLength(1);
  });

  it('uploads a record missing from the account after "keep", without asking again', async () => {
    await start({ entries: [entry] });
    mocks.writeError = 'offline';
    await act(async () => { await model.resolveConflicts(model.conflicts, 'device'); });
    mocks.writeError = null;
    await act(async () => { await model.retrySync(); });
    expect(model.conflicts).toEqual([]);
    expect(saved().pending).toEqual([]);
  });

  it('keeps the account: replaces or removes locally, drops queued writes and sends nothing', async () => {
    const ended: Goal = { ...goal, status: 'completed' }; // no progress pass
    mocks.goals = [goalToRemote({ ...ended, title: 'Server' }, A.id)];
    await start({ entries: [entry], goals: [ended], pending: [{ table: 'goals', kind: 'upsert', id: 'g', value: ended }] });
    expect(model.conflicts).toHaveLength(2);
    await act(async () => { await model.resolveConflicts(model.conflicts, 'account'); });
    expect(model.entries).toEqual([]);
    expect(model.goals[0].title).toBe('Server');
    expect(model.conflicts).toEqual([]);
    expect(saved().pending).toEqual([]);
    expect(mocks.writes).toEqual([]);
  });

  it('skips a choice made on an account value that has changed since', async () => {
    mocks.entries = [{ ...entry, count: 1 }];
    await start({ entries: [entry] });
    const shown = model.conflicts;
    mocks.entries = [{ ...entry, count: 5 }];
    await act(async () => { await model.retrySync(); });
    await act(async () => { await model.resolveConflicts(shown, 'account'); });
    expect(model.entries[0].count).toBe(2);
    expect(model.conflicts).toMatchObject([{ server: { count: 5 } }]);
  });

  it('changes nothing when the choice cannot be saved', async () => {
    mocks.entries = [{ ...entry, count: 1 }];
    await start({ entries: [entry] });
    failWrites = true;
    await act(async () => { await expect(model.resolveConflicts(model.conflicts, 'account')).rejects.toThrow('disk full'); });
    expect(model.entries[0].count).toBe(2);
    expect(model.conflicts).toHaveLength(1);
  });

  it('rejects a choice that arrives after switching accounts', async () => {
    await start({ entries: [entry] });
    const { conflicts, resolveConflicts } = model;
    data.set(accountDataKey('account-b'), JSON.stringify({ entries: [], goals: [], pending: [] }));
    mocks.user = { id: 'account-b' };
    await act(async () => { tree?.update(element()); });
    await act(async () => { await expect(resolveConflicts(conflicts, 'account')).rejects.toThrow(); });
    expect(model.conflicts).toEqual([]);
    expect(saved().entries).toEqual([entry]);
    expect(saved('account-b').entries).toEqual([]);
  });

  it('does not list a conflicting record the user has deleted', async () => {
    await start({ entries: [entry] });
    await act(async () => { await model.removeEntry('e'); });
    expect(model.conflicts).toEqual([]);
  });
});
