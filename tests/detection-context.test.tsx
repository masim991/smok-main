import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  user: null as null | { id: string },
  ready: true,
  store: new Map<string, string>(),
  entries: [] as { id: string; date: string; count: number; notes?: string }[],
  writes: [] as { count: number; notes?: string; opts?: { id?: string; date?: string } }[],
  failWrite: false,
  resume: undefined as undefined | ((state: string) => void),
}));

vi.mock('react-native', () => ({ AppState: { addEventListener: (_: string, fn: (state: string) => void) => { mocks.resume = fn; return { remove() {} }; } } }));
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (k: string) => mocks.store.get(k) ?? null,
    setItem: async (k: string, v: string) => { mocks.store.set(k, v); },
    removeItem: async (k: string) => { mocks.store.delete(k); },
  },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/components/contexts/DataContext', () => ({
  useData: () => ({
    ready: mocks.ready,
    entries: mocks.entries,
    addEntry: async (count: number, notes?: string, opts?: { id?: string; date?: string }) => {
      if (mocks.failWrite) throw new Error('Data is still loading');
      // Like DataContext: a repeated id is a no-op.
      if (opts?.id && mocks.writes.some(w => w.opts?.id === opts.id)) return;
      mocks.writes.push({ count, notes, opts });
    },
  }),
}));

import { DetectionProvider, useDetection } from '../contexts/DetectionContext';
import { candidatesKey, DETECTION_EVENTS_KEY, DETECTION_MODE_KEY, DETECTION_OWNER_KEY, LEGACY_AUTO_COUNT_KEY } from '../lib/detectionCandidates';
import { STAY_PENDING_COUNT_KEY } from '../lib/stayPendingCount';

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let tree: ReactTestRenderer | undefined;
let model: ReturnType<typeof useDetection>;
const seen: number[] = [];
function Probe() { model = useDetection(); seen.push(model.candidates.length); return null; }
const element = () => <DetectionProvider><Probe /></DetectionProvider>;
const settle = () => act(async () => { for (let i = 0; i < 20; i += 1) await new Promise(r => setTimeout(r, 0)); });
const until = (check: () => void) => act(async () => { await vi.waitFor(check, { timeout: 3000, interval: 10 }); });
const mount = async () => { await act(async () => { tree = create(element()); }); await settle(); };
const rerender = async () => { await act(async () => { tree?.update(element()); }); await settle(); };
const event = (key: string, owner: string | null, at = new Date().toISOString()) => ({ key, owner, at, stayKey: key });
const stored = (owner: string) => JSON.parse(mocks.store.get(candidatesKey(owner)) ?? '[]');

beforeEach(() => { mocks.user = null; mocks.ready = true; mocks.store = new Map(); mocks.writes = []; mocks.entries = []; mocks.failWrite = false; seen.length = 0; });
afterEach(async () => { if (tree) await act(async () => { tree?.unmount(); }); tree = undefined; });

describe('detection queue', () => {
  it('writes nothing for a signed-out user and clears the owner key', async () => {
    mocks.store.set(DETECTION_OWNER_KEY, 'old');
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('e1', 'A')]));
    await mount();
    expect(mocks.store.has(DETECTION_OWNER_KEY)).toBe(false);
    expect(JSON.parse(mocks.store.get(DETECTION_EVENTS_KEY)!).map((e: { key: string }) => e.key)).toEqual(['e1']);
    expect(model.candidates).toEqual([]);
  });

  it('moves only this account’s events into confirm candidates while auto counting is off', async () => {
    mocks.user = { id: 'A' };
    mocks.store.set(LEGACY_AUTO_COUNT_KEY, 'false');
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('a1', 'A'), event('b1', 'B'), event('n1', null)]));
    await mount();
    expect(mocks.store.get(DETECTION_OWNER_KEY)).toBe('A');
    expect(model.candidates.map(c => c.stayKey)).toEqual(['a1']);
    expect(JSON.parse(mocks.store.get(DETECTION_EVENTS_KEY)!).map((e: { key: string }) => e.key)).toEqual(['b1']);
    expect(mocks.writes).toEqual([]);
  });

  it('auto-records stay candidates with their own id and date, but never legacy counts', async () => {
    mocks.user = { id: 'A' };
    const at = new Date(Date.now() - 60_000).toISOString();
    mocks.store.set(DETECTION_MODE_KEY, 'auto');
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('a1', 'A', at)]));
    mocks.store.set(STAY_PENDING_COUNT_KEY, '3');
    await mount();
    await until(() => { expect(mocks.writes).toHaveLength(1); expect(model.candidates.map(c => [c.source, c.count])).toEqual([['legacy', 3]]); });
    expect(mocks.writes[0]).toMatchObject({ count: 1, opts: { date: at } });
    expect(mocks.store.get(STAY_PENDING_COUNT_KEY)).toBe('0');
  });

  it('auto-records a stay found days ago, with its own date', async () => {
    mocks.user = { id: 'A' };
    const at = new Date(Date.now() - 3 * 24 * 60 * 60_000).toISOString();
    mocks.store.set(DETECTION_MODE_KEY, 'auto');
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('a1', 'A', at), event('bad', 'A', 'nope'), event('b1', 'B', at)]));
    await mount();
    await until(() => { expect(mocks.writes).toHaveLength(1); expect(model.candidates).toEqual([]); });
    expect(mocks.writes[0]).toMatchObject({ count: 1, opts: { date: at } });
    // The other account's stay waits for its own sign-in.
    expect(JSON.parse(mocks.store.get(DETECTION_EVENTS_KEY)!).map((e: { key: string }) => e.key)).toEqual(['b1']);
  });

  it.each(['auto', 'confirm'])('takes a stay and a zone visit at the same time for one cigarette (%s)', async mode => {
    mocks.user = { id: 'A' };
    const at = Date.now() - 60 * 60_000;
    mocks.store.set(DETECTION_MODE_KEY, mode);
    mocks.entries = [{ id: 'z', date: new Date(at).toISOString(), count: 1, notes: '[#geo] zone=Station; dwell>=3m' }];
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('same', 'A', new Date(at - 60_000).toISOString()), event('later', 'A', new Date(at + 30 * 60_000).toISOString())]));
    await mount();
    if (mode === 'auto') await until(() => { expect(mocks.writes).toHaveLength(1); });
    else expect(model.candidates.map(c => c.stayKey)).toEqual(['later']);
  });

  it('asks once when a zone visit is reported while the stay is still waiting', async () => {
    mocks.user = { id: 'A' };
    mocks.store.set(DETECTION_MODE_KEY, 'confirm');
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('stay', 'A')]));
    await mount();
    await act(async () => { await model.report({ note: '[#geo] zone=Station; dwell>=3m', stayKey: 'zone:1', detectedAt: new Date().toISOString() }); });
    expect(model.candidates.map(c => c.stayKey)).toEqual(['stay']);
  });

  it('drops a stay nobody confirmed within a day', async () => {
    mocks.user = { id: 'A' };
    mocks.store.set(DETECTION_MODE_KEY, 'confirm');
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('a1', 'A', new Date(Date.now() - 25 * 60 * 60_000).toISOString())]));
    await mount();
    expect(model.candidates).toEqual([]);
    expect(mocks.writes).toEqual([]);
    expect(mocks.store.get(DETECTION_EVENTS_KEY)).toBe('[]');
  });

  it('waits for review by default, and a saved mode wins over the old boolean', async () => {
    mocks.user = { id: 'A' };
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('a1', 'A')]));
    await mount();
    expect(mocks.writes).toEqual([]);
    expect(model.candidates.map(c => c.stayKey)).toEqual(['a1']);
    mocks.store.set(DETECTION_MODE_KEY, 'confirm');
    mocks.store.set(LEGACY_AUTO_COUNT_KEY, 'true');
    await act(async () => { await model.report({ note: 'z', stayKey: 'zone:1:0', detectedAt: new Date(Date.now() - 60 * 60_000).toISOString() }); });
    await act(async () => { await model.report({ note: 'z', stayKey: 'zone:1:0', detectedAt: new Date(Date.now() - 60 * 60_000).toISOString() }); });
    expect(model.candidates.map(c => [c.source, c.stayKey])).toEqual([['stay', 'a1'], ['zone', 'zone:1:0']]);
    expect(mocks.writes).toEqual([]);
  });

  it('records a reappearing event only once in auto mode', async () => {
    mocks.user = { id: 'A' };
    mocks.store.set(DETECTION_MODE_KEY, 'auto');
    const again = JSON.stringify([event('a1', 'A', new Date(Date.now() - 1000).toISOString())]);
    mocks.store.set(DETECTION_EVENTS_KEY, again);
    await mount();
    await until(() => expect(model.candidates).toEqual([]));
    // The background re-writes the handled event (stale read, or a crash before its flag was saved).
    // A restarted task may re-report the stay with a newer time.
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('a1', 'A', new Date().toISOString())]));
    await act(async () => { mocks.resume?.('active'); });
    await until(() => expect(mocks.store.get(DETECTION_EVENTS_KEY)).toBe('[]'));
    await settle();
    expect(mocks.writes).toHaveLength(1);
  });

  it('keeps the candidate when the auto write fails', async () => {
    mocks.user = { id: 'A' };
    mocks.failWrite = true;
    mocks.store.set(DETECTION_MODE_KEY, 'auto');
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('a1', 'A')]));
    await mount();
    expect(model.candidates.map(c => c.stayKey)).toEqual(['a1']);
    expect(stored('A')).toHaveLength(1);
  });

  it('accepts once, dismisses without writing', async () => {
    mocks.user = { id: 'A' };
    mocks.store.set(LEGACY_AUTO_COUNT_KEY, 'false');
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('a1', 'A'), event('a2', 'A')]));
    await mount();
    const [first, second] = model.candidates;
    await act(async () => { await model.accept(first.id); });
    await act(async () => { await model.accept(first.id); });
    await act(async () => { await model.dismiss(second.id); });
    expect(mocks.writes.map(w => w.opts?.id)).toEqual([first.id]);
    expect(model.candidates).toEqual([]);
    expect(stored('A')).toEqual([]);
  });

  it('never shows or accepts A’s candidates for B, and keeps A’s list', async () => {
    mocks.user = { id: 'A' };
    mocks.store.set(LEGACY_AUTO_COUNT_KEY, 'false');
    mocks.store.set(DETECTION_EVENTS_KEY, JSON.stringify([event('a1', 'A')]));
    await mount();
    const aId = model.candidates[0].id;
    seen.length = 0;
    mocks.user = { id: 'B' };
    await act(async () => { tree?.update(element()); });
    await act(async () => { await model.accept(aId); });
    await settle();
    expect(seen.every(n => n === 0)).toBe(true);
    expect(mocks.writes).toEqual([]);
    expect(stored('A')).toHaveLength(1);
    expect(mocks.store.get(DETECTION_OWNER_KEY)).toBe('B');
  });

  it('waits for the data scope before draining', async () => {
    mocks.user = { id: 'A' };
    mocks.ready = false;
    mocks.store.set(STAY_PENDING_COUNT_KEY, '2');
    await mount();
    expect(mocks.store.get(STAY_PENDING_COUNT_KEY)).toBe('2');
    mocks.ready = true;
    await rerender();
    expect(model.candidates.map(c => c.count)).toEqual([2]);
  });
});
