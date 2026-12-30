import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { flushStayPendingCount } from '@/lib/stayPendingCount';
import {
  addCandidate, autoAccepts, candidatesKey, DETECTION_EVENTS_KEY, DETECTION_OWNER_KEY, eventCandidate, expireCandidates,
  DETECTION_MODE_KEY, resolveDetectionMode, LEGACY_AUTO_COUNT_KEY, legacyCandidate, parseCandidates, parseEvents, removeEvents, splitEvents,
  stableCandidateId, takeCandidate, visitLogged, type DetectionCandidate,
} from '@/lib/detectionCandidates';

type DetectionValue = {
  candidates: DetectionCandidate[];
  accept: (id: string) => Promise<void>;
  dismiss: (id: string) => Promise<void>;
  // Foreground detections (e.g. a smoking-zone stay) waiting for review; ignored while signed out.
  report: (found: { note: string; stayKey: string; detectedAt: string }) => Promise<void>;
};

const DetectionContext = createContext<DetectionValue | undefined>(undefined);
const POLL_MS = 5000;

export function DetectionProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { entries, addEntry, ready } = useData();
  const userId = user?.id ?? null;
  const [state, setState] = useState<{ owner: string | null; list: DetectionCandidate[] }>({ owner: null, list: [] });
  // The polling loop outlives renders; refs give it the current account and writer.
  const live = useRef({ userId, ready, entries, addEntry, state });
  live.current = { userId, ready, entries, addEntry, state };
  const queue = useRef(Promise.resolve());
  const draining = useRef(false);

  // Serialized read-modify-write of one account's list. Refuses when the account changed, so A's list never lands in B.
  const update = useCallback((owner: string, change: (list: DetectionCandidate[]) => DetectionCandidate[]) => {
    const task = queue.current.catch(() => undefined).then(async () => {
      if (live.current.userId !== owner) throw new Error('Account changed');
      const key = candidatesKey(owner);
      const next = change(parseCandidates(await AsyncStorage.getItem(key)));
      if (live.current.userId !== owner) throw new Error('Account changed');
      await AsyncStorage.setItem(key, JSON.stringify(next));
      // A late write for A must not replace B's list on screen.
      if (live.current.userId === owner) setState({ owner, list: next });
      return next;
    });
    queue.current = task.then(() => undefined, () => undefined);
    return task;
  }, []);

  // The candidate id becomes the entry id, so a retry after a crash cannot record it twice.
  // The candidate is removed only after the write succeeds.
  const record = useCallback(async (owner: string, candidate: DetectionCandidate) => {
    if (live.current.userId !== owner) throw new Error('Account changed');
    await live.current.addEntry(candidate.count, candidate.note, { id: candidate.id, date: candidate.detectedAt });
    await update(owner, list => takeCandidate(list, candidate.id).list);
  }, [update]);

  const accept = useCallback(async (id: string) => {
    const { userId: owner, state: current } = live.current;
    const candidate = owner && current.owner === owner ? current.list.find(c => c.id === id) : undefined;
    if (owner && candidate) await record(owner, candidate);
  }, [record]);

  const dismiss = useCallback(async (id: string) => {
    const owner = live.current.userId;
    if (owner) await update(owner, list => takeCandidate(list, id).list);
  }, [update]);

  const report = useCallback(async (found: { note: string; stayKey: string; detectedAt: string }) => {
    const owner = live.current.userId;
    if (owner && !visitLogged(live.current.entries, 'zone', found.detectedAt)) await update(owner, list => addCandidate(list, { ...found, id: stableCandidateId(found.stayKey), source: 'zone', count: 1 }));
  }, [update]);

  const drain = useCallback(async () => {
    const { userId: owner, ready: dataReady } = live.current;
    if (!owner || !dataReady || draining.current) return;
    draining.current = true;
    try {
      const now = Date.now();
      const mode = resolveDetectionMode(await AsyncStorage.getItem(DETECTION_MODE_KEY), await AsyncStorage.getItem(LEGACY_AUTO_COUNT_KEY));
      const { mine, done } = splitEvents(parseEvents(await AsyncStorage.getItem(DETECTION_EVENTS_KEY)), owner, now, mode);
      const list = await update(owner, current => expireCandidates(
        mine.map(eventCandidate).filter(c => !visitLogged(live.current.entries, 'stay', c.detectedAt)).reduce(addCandidate, current), now, mode));
      // Saved first, then removed from a fresh read: a crash duplicates (deduped by stayKey), never loses.
      if (done.length) {
        const latest = parseEvents(await AsyncStorage.getItem(DETECTION_EVENTS_KEY));
        await AsyncStorage.setItem(DETECTION_EVENTS_KEY, JSON.stringify(removeEvents(latest, done)));
      }
      await flushStayPendingCount(AsyncStorage, async count => { await update(owner, current => addCandidate(current, legacyCandidate(count, Date.now()))); }, true);
      for (const c of list.filter(c => autoAccepts(mode, c))) {
        // A failed write (e.g. data still loading) leaves the candidate for the next pass.
        await record(owner, c).catch(() => undefined);
      }
    } catch (e) {
      console.warn('Detection queue kept for retry', e);
    } finally {
      draining.current = false;
    }
  }, [update, record]);

  // Load the account's list and mark who owns new background events; ownerless events are discarded.
  useEffect(() => {
    let cancelled = false;
    setState({ owner: null, list: [] });
    if (!userId) {
      AsyncStorage.removeItem(DETECTION_OWNER_KEY).catch(() => undefined);
      return;
    }
    AsyncStorage.setItem(DETECTION_OWNER_KEY, userId).catch(() => undefined);
    AsyncStorage.getItem(candidatesKey(userId)).then(raw => {
      if (!cancelled) setState({ owner: userId, list: expireCandidates(parseCandidates(raw), Date.now()) });
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    if (userId && ready) void drain();
  }, [userId, ready, drain]);

  useEffect(() => {
    const id = setInterval(() => { void drain(); }, POLL_MS);
    const sub = AppState.addEventListener('change', next => { if (next === 'active') void drain(); });
    return () => { clearInterval(id); sub.remove(); };
  }, [drain]);

  const candidates = useMemo(() => (state.owner !== null && state.owner === userId ? state.list : []), [state, userId]);
  const value = useMemo(() => ({ candidates, accept, dismiss, report }), [candidates, accept, dismiss, report]);
  return <DetectionContext.Provider value={value}>{children}</DetectionContext.Provider>;
}

export function useDetection(): DetectionValue {
  const value = useContext(DetectionContext);
  if (!value) throw new Error('useDetection must be used within a DetectionProvider');
  return value;
}
