import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { DataProvider, useData } from '../components/contexts/DataContext';
import { useDeleteUndo } from '../components/log/useDeleteUndo';
import { accountDataKey, reconcileRemote } from '../lib/syncPolicy';
import { onlyProgressDiffers } from '../lib/goalUpdates';
import { goalToRemote } from '../lib/remoteRecords';
import type { Goal } from '../lib/dataTypes';

const m = vi.hoisted(() => ({
  user: { id: 'A' }, offline: false, hold: null as null | Promise<void>, tables: [] as string[],
  rows: { goals: new Map<string, any>(), entries: new Map<string, any>() } as Record<string, Map<string, any>>,
}));
vi.mock('react-native', () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: m.user }) }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: {} }));
vi.mock('@/components/services/notifications/LocalNotifications', () => ({ notificationService: { scheduleGoalReminder: vi.fn(async () => undefined) } }));
vi.mock('@/lib/supabase', () => ({ supabase: { from: (table: string) => { m.tables.push(table); return {
  // Dates come back the way Postgres spells them.
  select: () => ({ eq: () => ({ order: () => ({ range: async () => ({ error: null, data: [...m.rows[table].values()].map(row => ({ ...row, ...(row.date ? { date: row.date.replace('Z', '+00:00') } : { start_date: row.start_date.replace('Z', '+00:00') }) })) }) }) }) }),
  upsert: async (row: any) => {
    if (m.offline) return { error: { message: 'offline' } };
    m.rows[table].set(row.id, row);
    return { error: null };
  },
  update: (row: any) => {
    const where: Record<string, any> = {};
    const query: any = {
      eq: (column: string, wanted: any) => { where[column] = wanted; return query; },
      then: (done: (result: any) => void) => {
        if (m.offline) return done({ error: { message: 'offline' } });
        const saved = m.rows[table].get(where.id);
        if (saved && Object.entries(where).every(([k, v]) => saved[k] === v)) m.rows[table].set(where.id, { ...saved, ...row });
        done({ error: null });
      },
    };
    return query;
  },
  delete: () => ({ eq: () => ({ eq: async (_: string, id: string) => {
    if (m.hold) await m.hold;
    if (m.offline) return { error: { message: 'offline' } };
    m.rows[table].delete(id);
    return { error: null };
  } }) }),
}; } } }));

const goal: Goal = { id: 'g', type: 'reduction', target: 3, currentValue: 3, title: 'limit', description: '', difficulty: 'easy', icon: '', status: 'active', startDate: '2026-01-01T00:00:00.000Z' };
const entry = { id: 'e', date: new Date(Date.now() - 86400000 * 3).toISOString(), count: 2, notes: '[trg] e=stress' };
const disk = new Map<string, string>();
const store: any = {
  getItem: async (k: string) => disk.get(k) ?? null,
  setItem: async (k: string, v: string) => { disk.set(k, v); },
  multiGet: async (keys: string[]) => keys.map(k => [k, disk.get(k) ?? null]),
};
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer;
let data: ReturnType<typeof useData>;
let del: ReturnType<typeof useDeleteUndo>;
function Probe() { data = useData(); del = useDeleteUndo(); return null; }
const app = () => <DataProvider storage={store}><Probe /></DataProvider>;
const entryQueue = () => JSON.parse(disk.get(accountDataKey('A'))!).pending.filter((p: any) => p.table === 'entries').map((p: any) => p.kind);

beforeEach(async () => {
  Object.assign(m, { user: { id: 'A' }, offline: false, hold: null });
  disk.clear();
  disk.set(accountDataKey('A'), JSON.stringify({ entries: [entry], goals: [goal], pending: [] }));
  disk.set(accountDataKey('B'), JSON.stringify({ entries: [], goals: [], pending: [] }));
  m.rows.goals = new Map([['g', goalToRemote(goal, 'A')]]);
  m.rows.entries = new Map([['e', { ...entry, user_id: undefined }]]);
  await act(async () => { tree = create(app()); });
  m.tables.length = 0;
});
afterEach(async () => { await act(async () => { tree.unmount(); }); });

describe('goal progress is recomputed, not a conflicting edit', () => {
  const pending = [{ table: 'goals' as const, kind: 'upsert' as const, id: 'g', value: goal }];
  const run = (local: Goal, server: Goal, queue = pending) => reconcileRemote([local], [server], queue, 'goals', onlyProgressDiffers);

  it('keeps the local value and leaves a queued upload in place', () => {
    expect(run(goal, { ...goal, currentValue: 1 })).toEqual({ records: [goal], conflicts: [], acknowledged: [] });
    expect(run(goal, { ...goal, currentValue: 1 }, [])).toEqual({ records: [goal], conflicts: [], acknowledged: [] });
  });
  it('does not ask when both devices completed a computed goal with different counts', () => {
    expect(run({ ...goal, status: 'completed' }, { ...goal, status: 'completed', currentValue: 1 }, []).conflicts).toEqual([]);
  });
  it.each<[string, Partial<Goal>, Partial<Goal>]>([
    ['another field differs', {}, { currentValue: 1, target: 5 }],
    ['one side ended', { status: 'completed' }, { currentValue: 1 }],
    ['both ended with another target', { status: 'completed' }, { status: 'completed', target: 5 }],
    ['both ended with a manual value', { status: 'completed', target: 50 }, { status: 'completed', target: 50, currentValue: 1 }],
    ['a percentage target', { target: 50 }, { target: 50, currentValue: 1 }],
    ['a manual legacy goal', { redMeanTitle: 'WEEKEND STRENGTH' }, { redMeanTitle: 'WEEKEND STRENGTH', currentValue: 1 }],
  ])('still conflicts when %s', (_, local, server) => {
    expect(run({ ...goal, ...local }, { ...goal, ...server }).conflicts).toEqual(['g']);
  });
  it('uploads an offline log and its goal progress after reconnecting, without a warning', async () => {
    m.offline = true;
    await act(async () => { await data.addEntry(1); });
    m.offline = false;
    await act(async () => { await data.retrySync(); });
    expect(data.syncError).toBeNull();
    expect(m.rows.entries.size).toBe(2);
    expect(m.rows.goals.get('g').current_value).toBe(2);
  });
});

describe('undo a deleted log', () => {
  it('brings back every log deleted in a row, not only the last one', async () => {
    await act(async () => { await data.addEntry(1, undefined, { id: 'f', date: entry.date }); });
    const second = data.entries.find(e => e.id === 'f')!;
    await act(async () => { await del.remove(entry); });
    await act(async () => { await del.remove(second); });
    expect(del.deleted.map(e => e.id)).toEqual(['e', 'f']);
    await act(async () => { await del.undo(); });
    expect(data.entries).toEqual([entry, second]);
    expect(del.deleted).toEqual([]);
    await act(async () => { await data.removeEntry('e'); }); // gone again some other way: no old offer
    expect(del.deleted).toEqual([]);
  });
  it('restores the same record and does not touch triggers', async () => {
    await act(async () => { await del.remove(entry); });
    expect(data.entries).toEqual([]);
    expect(del.deleted).toEqual([entry]);
    await act(async () => { await del.undo(); });
    expect(data.entries).toEqual([entry]);
    expect(del.deleted).toEqual([]);
    expect(m.rows.entries.get('e')).toMatchObject({ count: 2, date: entry.date, notes: entry.notes });
    expect(m.tables).not.toContain('triggers');
  });
  it('replaces a waiting delete while offline', async () => {
    m.offline = true;
    await act(async () => { await del.remove(entry); });
    await act(async () => { await del.undo(); });
    expect(entryQueue()).toEqual(['upsert']);
  });
  it('keeps the record on the server when undone during the delete', async () => {
    let release!: () => void;
    m.hold = new Promise<void>(r => { release = r; });
    let removing!: Promise<void>; let undoing!: Promise<void>;
    await act(async () => { removing = del.remove(entry); });
    await act(async () => { undoing = del.undo(); });
    await act(async () => { release(); await removing; await undoing; });
    expect(data.entries).toEqual([entry]);
    expect(m.rows.entries.has('e')).toBe(true);
  });
  it('is dropped when the account changes', async () => {
    await act(async () => { await del.remove(entry); });
    const stale = del.undo;
    m.user = { id: 'B' };
    await act(async () => { tree.update(app()); });
    expect(del.deleted).toEqual([]);
    await act(async () => { await stale(); });
    expect(data.entries).toEqual([]);
  });
});
