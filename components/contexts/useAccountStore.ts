import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { type IStorage } from "@/components/services/storage/Storage"
import { localMemoryStorage } from "@/components/services/storage/LocalMemoryStorage"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import { conflictKey, queueMutation, reconcileRemote, sameRecord, type PendingMutation, type RemoteConflict } from "@/lib/syncPolicy"
import { fetchAll } from "@/lib/fetchAll"
import { errorMessage } from "@/lib/errorMessage"
import { onlyProgressDiffers } from "@/lib/goalUpdates"
import i18n from "i18next"
import { entryToRemote, goalProgressToRemote, goalToRemote, remoteToGoal } from "@/lib/remoteRecords"
import { readAccountData, readLegacyData, writeAccountData, type AccountMutation, type AccountSnapshot } from "@/lib/accountStorage"
import type { Goal, SmokeEntry } from "@/lib/dataTypes"

// A new log has no `base` and its id is its own, so it can always be sent; a changed one may differ on the account by now.
const isEdit = (item: AccountMutation) => item.kind === 'upsert' && !item.derived && (item.table === 'goals' || !!item.base)

type StoredConflict = RemoteConflict<SmokeEntry | Goal>
export type SyncConflict =
  | { table: 'entries'; id: string; local: SmokeEntry; server: SmokeEntry | null }
  | { table: 'goals'; id: string; local: Goal; server: Goal | null }

// The signed-in account's local snapshot, its write queues and Supabase sync. Moved verbatim from DataProvider.
// visible* are scope-checked and are what screens may read; raw* are the unchecked state, used only where
// DataProvider used them before the split (completeGoal title lookup, goal progress pass and its effect).
export function useAccountStore(storage?: IStorage) {
  const store = storage ?? localMemoryStorage
  const [entries, setEntries] = useState<SmokeEntry[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [pending, setPending] = useState<AccountMutation[]>([])
  const [syncError, setSyncError] = useState<string | null>(null)
  // The last error from the connection. While it is the one shown, trying again later can help.
  const networkError = useRef<string | null>(null)
  const shownError = useRef(syncError)
  shownError.current = syncError
  const [storedConflicts, setStoredConflicts] = useState<StoredConflict[]>([])
  const conflictsRef = useRef<StoredConflict[]>([])
  const [legacyDataAvailable, setLegacyDataAvailable] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const { user } = useAuth()
  const scope = user?.id ?? 'guest'
  const scopeRef = useRef(scope)
  scopeRef.current = scope
  const [loadedScope, setLoadedScope] = useState<string | null>(null)
  // Until the new account finishes loading, state still holds the previous account; read nothing.
  const visibleEntries = useMemo(() => (loadedScope === scope ? entries : []), [loadedScope, scope, entries])
  const visibleGoals = useMemo(() => (loadedScope === scope ? goals : []), [loadedScope, scope, goals])
  // A record deleted here since the last sync has nothing left to choose.
  const conflicts = useMemo(() => storedConflicts.flatMap(item => {
    const local = (item.table === 'entries' ? visibleEntries : visibleGoals).find(record => record.id === item.id)
    return local ? [{ ...item, local } as SyncConflict] : []
  }), [storedConflicts, visibleEntries, visibleGoals])
  const snapshotRef = useRef<AccountSnapshot>({ entries: [], goals: [], pending: [] })
  const writeQueue = useRef(Promise.resolve())
  const localQueue = useRef(Promise.resolve())
  const flushInFlight = useRef<Promise<boolean> | null>(null)
  const retryInFlight = useRef<{ sync: () => Promise<void>; run: Promise<void> } | null>(null)
  const blockedMutations = useRef(new Set<string>())
  // Edits of records the account already has. Another device may have edited or deleted the record since,
  // so they are sent only after a sync has compared them with the account.
  const uncheckedEdits = useRef(new Set<string>())
  // When each record last reached the account, as a running number. Tells a sync which rows it read too early.
  const sent = useRef({ count: 0, at: new Map<string, number>() })
  const [loadAttempt, setLoadAttempt] = useState(0)

  const showConflicts = useCallback((next: StoredConflict[]) => {
    conflictsRef.current = next
    setStoredConflicts(next)
  }, [])

  const showNetworkError = useCallback((message: string) => {
    networkError.current = message
    setSyncError(message)
  }, [])

  const persist = useCallback(async (snapshot: AccountSnapshot) => {
    writeQueue.current = writeQueue.current.catch(() => undefined).then(async () => {
      await writeAccountData(store, user?.id ?? null, snapshot)
    })
    await writeQueue.current
    if (scopeRef.current === (user?.id ?? 'guest')) {
      snapshotRef.current = snapshot
      setEntries(snapshot.entries)
      setGoals(snapshot.goals)
      setPending(snapshot.pending)
    }
  }, [store, user?.id])

  const enqueueLocal = useCallback(async <T,>(work: () => Promise<T>): Promise<T> => {
    const task = localQueue.current.catch(() => undefined).then(work)
    localQueue.current = task.then(() => undefined, () => undefined)
    return task
  }, [])

  // Resolves to false when an upload failed.
  const flushPending = useCallback(async () => {
    if (!user) return true
    if (flushInFlight.current) return flushInFlight.current
    const userId = user.id
    const task = (async () => {
      const attempted = new Set<AccountMutation>()
      let ok = true
      while (true) {
        const operation = snapshotRef.current.pending.find(item => !attempted.has(item))
        if (!operation || scopeRef.current !== userId) break
        attempted.add(operation)
        const key = conflictKey(operation)
        if (blockedMutations.current.has(key) || uncheckedEdits.current.has(key)) continue
        try {
          const query = supabase.from(operation.table)
          let result: { error: { message: string } | null }
          if (operation.kind === 'delete') {
            result = await query.delete().eq('user_id', userId).eq('id', operation.id)
          } else if (operation.table === 'entries') {
            result = await query.upsert(entryToRemote(operation.value as SmokeEntry, userId))
          } else if (operation.derived) {
            // Only while it is still the same running goal there. Otherwise nothing changes and the next sync compares them.
            const goal = operation.value as Goal
            result = await query.update(goalProgressToRemote(goal)).eq('user_id', userId).eq('id', operation.id)
              .eq('status', 'active').eq('target', goal.target)
          } else {
            result = await query.upsert(goalToRemote(operation.value as Goal, userId))
          }
          if (result.error) throw result.error
          sent.current.at.set(key, ++sent.current.count)
          await enqueueLocal(async () => {
            const current = snapshotRef.current
            if (current.pending.includes(operation)) {
              await persist({ ...current, pending: current.pending.filter(item => item !== operation) })
            } else if (current.pending.some(item => conflictKey(item) === key)) {
              // Edited again during the upload: the account now holds what was just sent.
              await persist({ ...current, pending: current.pending.map(item => (conflictKey(item) === key ? { ...item, base: operation.value } : item)) })
            }
          })
        } catch (error) {
          if (isEdit(operation) && scopeRef.current === userId) uncheckedEdits.current.add(key)
          showNetworkError(i18n.t('sync.uploadFailed', { message: errorMessage(error) }))
          ok = false
        }
      }
      return ok
    })()
    flushInFlight.current = task
    try { return await task } finally { flushInFlight.current = null }
  }, [persist, user?.id, enqueueLocal, showNetworkError])

  // Remote data is merged conservatively; local-only and conflicting rows are never overwritten.
  const syncFromSupabase = useCallback(async () => {
    if (!user || loadedScope !== user.id) return
    const userId = user.id
    const startedAt = sent.current.count
    const errorBefore = shownError.current
    const readTooEarly = (table: 'entries' | 'goals', id: string) => (sent.current.at.get(conflictKey({ table, id })) ?? 0) > startedAt
    try {
      const allEntries = await fetchAll<SmokeEntry>((from, to) => supabase.from('entries')
        .select('id,date,count,notes').eq('user_id', userId).order('id').range(from, to))
      const remoteGoals = await fetchAll<any>((from, to) => supabase.from('goals')
        .select('id,type,target,start_date,status,current_value,title,description,completed_at,difficulty,icon,red_mean_title,red_mean_description')
        .eq('user_id', userId).order('id').range(from, to))
      if (scopeRef.current !== userId) return
      await enqueueLocal(async () => {
        if (scopeRef.current !== userId) return
        const local = snapshotRef.current
        const unsettled = new Set(local.conflicts)
        // This device's copy of a record sent after the read started is newer than what was read.
        const remoteEntries = allEntries.filter(item => !readTooEarly('entries', item.id))
        const serverGoals = remoteGoals.map(remoteToGoal).filter(item => !readTooEarly('goals', item.id))
        const mergedEntries = reconcileRemote(local.entries, remoteEntries, local.pending as PendingMutation<SmokeEntry>[], 'entries', undefined, unsettled)
        const goalsById = new Map(serverGoals.map(item => [item.id, item]))
        // Completed by itself on two devices: the account's day and count win, so every device shows the same.
        const localGoals = local.goals.map(item => {
          const server = goalsById.get(item.id)
          return server && item.status === 'completed' && server.status === 'completed' && onlyProgressDiffers(item, server) ? server : item
        })
        const mergedGoals = reconcileRemote(localGoals, serverGoals, local.pending as PendingMutation<Goal>[], 'goals', onlyProgressDiffers, unsettled)
        const acknowledged = new Set([...mergedEntries.acknowledged.map(id => `entries:${id}`), ...mergedGoals.acknowledged.map(id => `goals:${id}`)])
        const entriesById = new Map(remoteEntries.map(item => [item.id, item]))
        const found: StoredConflict[] = [
          ...mergedEntries.conflicts.map(id => ({ table: 'entries' as const, id, server: entriesById.get(id) ?? null })),
          ...mergedGoals.conflicts.map(id => ({ table: 'goals' as const, id, server: goalsById.get(id) ?? null })),
        ].filter(item => !readTooEarly(item.table, item.id))
        const blocked = found.map(conflictKey)
        const next: AccountSnapshot = {
          entries: mergedEntries.records, goals: mergedGoals.records,
          pending: local.pending.filter(item => !acknowledged.has(`${item.table}:${item.id}`)),
          legacyImported: local.legacyImported,
          conflicts: blocked,
        }
        blockedMutations.current = new Set(blocked)
        // Records read too early were not compared, so their edits wait for the next sync.
        uncheckedEdits.current = new Set([...uncheckedEdits.current].filter(key => (sent.current.at.get(key) ?? 0) > startedAt))
        await persist(next)
        if (scopeRef.current !== userId) return
        showConflicts(found)
      })
      await flushInFlight.current?.catch(() => undefined) // that run may already have passed over edits this sync has just checked
      // Only now: cleared earlier, the warning would blink and be read out again on every failed retry.
      // An error of another kind that came up during this sync, such as a full phone, stays.
      if (await flushPending() && scopeRef.current === userId) {
        setSyncError(now => (now === errorBefore || now === networkError.current ? null : now))
      }
    } catch (error) {
      showNetworkError(i18n.t('sync.downloadFailed', { message: errorMessage(error) }))
    }
  }, [user?.id, loadedScope, persist, flushPending, enqueueLocal, showConflicts, showNetworkError])

  // Applies the user's choice. `chosen` is what the screen showed: an item settled or changed on the account since is skipped.
  const resolveConflicts = useCallback(async (chosen: readonly StoredConflict[], keep: 'device' | 'account') => {
    await enqueueLocal(async () => {
      if (!user || loadedScope !== user.id || scopeRef.current !== user.id) throw new Error('Data is still loading')
      const shown = new Map(chosen.map(item => [conflictKey(item), item]))
      const settled = conflictsRef.current.filter(item => shown.has(conflictKey(item)) && sameRecord(shown.get(conflictKey(item))?.server, item.server))
      if (!settled.length) return
      const current = snapshotRef.current
      let { entries: nextEntries, goals: nextGoals, pending: nextPending } = current
      const settle = <T extends { id: string }>(list: T[], item: StoredConflict): T[] => {
        const local = list.find(record => record.id === item.id)
        if (keep === 'device') {
          // The user has seen this account value, so it is the base: a failed upload is not asked about again.
          if (local) nextPending = [...nextPending.filter(op => conflictKey(op) !== conflictKey(item)), { table: item.table, kind: 'upsert', id: item.id, value: local as unknown as SmokeEntry | Goal, base: item.server ?? undefined }]
          return list
        }
        // Deleted here meanwhile: that newer choice stays queued.
        if (!local) return list
        nextPending = nextPending.filter(op => conflictKey(op) !== conflictKey(item))
        return item.server ? list.map(record => (record.id === item.id ? item.server as unknown as T : record)) : list.filter(record => record.id !== item.id)
      }
      for (const item of settled) {
        if (item.table === 'entries') nextEntries = settle(nextEntries, item)
        else nextGoals = settle(nextGoals, item)
      }
      const keys = new Set(settled.map(conflictKey))
      const remaining = conflictsRef.current.filter(item => !keys.has(conflictKey(item)))
      await persist({ ...current, entries: nextEntries, goals: nextGoals, pending: nextPending, conflicts: remaining.map(conflictKey) })
      if (scopeRef.current !== user.id) return
      // Only after the save, so a failed one leaves the items blocked and on screen.
      blockedMutations.current = new Set(remaining.map(conflictKey))
      for (const key of keys) uncheckedEdits.current.delete(key)
      showConflicts(remaining)
    })
    await flushPending()
  }, [user?.id, loadedScope, persist, flushPending, enqueueLocal, showConflicts])

  const saveLocal = useCallback(async (
    nextEntries: SmokeEntry[] | ((current: SmokeEntry[]) => SmokeEntry[]),
    nextGoals: Goal[] | ((current: Goal[], entriesAfter: SmokeEntry[]) => Goal[]),
    mutations: AccountMutation[] | ((entries: SmokeEntry[], goals: Goal[]) => AccountMutation[]) = [],
  ) => {
    const changed = await enqueueLocal(async () => {
      if (loadedScope !== scope || scopeRef.current !== scope) throw new Error('Data is still loading')
      const current = snapshotRef.current
      const entriesAfter = typeof nextEntries === 'function' ? nextEntries(current.entries) : nextEntries
      const goalsAfter = typeof nextGoals === 'function' ? nextGoals(current.goals, entriesAfter) : nextGoals
      const operations = typeof mutations === 'function' ? mutations(entriesAfter, goalsAfter) : mutations
      if (entriesAfter === current.entries && goalsAfter === current.goals && operations.length === 0) return false
      let nextPending = current.pending
      if (user) for (const mutation of operations) {
        const before = (mutation.table === 'entries' ? current.entries : current.goals).find(item => item.id === mutation.id)
        nextPending = queueMutation(nextPending, { ...mutation, base: before })
      }
      await persist({ ...current, entries: entriesAfter, goals: goalsAfter, pending: nextPending })
      for (const { table, id } of operations) {
        const queued = nextPending.find(item => item.table === table && item.id === id)
        if (queued?.base && isEdit(queued)) uncheckedEdits.current.add(conflictKey(queued))
      }
      return operations.length > 0
    }).catch(error => {
      setSyncError(i18n.t('sync.saveFailed', { message: errorMessage(error) }))
      throw error
    })
    if (user && changed) await (uncheckedEdits.current.size ? syncFromSupabase() : flushPending())
  }, [loadedScope, scope, user?.id, persist, flushPending, syncFromSupabase, enqueueLocal])

  const importLegacyData = useCallback(async () => {
    if (!user || loadedScope !== user.id) throw new Error('Sign in before importing local records')
    const { entries: oldEntries, goals: oldGoals } = await readLegacyData(store)
    await enqueueLocal(async () => {
      const current = snapshotRef.current
      const entryIds = new Set(current.entries.map(item => item.id))
      const goalIds = new Set(current.goals.map(item => item.id))
      const extraEntries = oldEntries.filter(item => !entryIds.has(item.id))
      const extraGoals = oldGoals.filter(item => !goalIds.has(item.id))
      let nextPending = current.pending
      for (const entry of extraEntries) nextPending = queueMutation(nextPending, { table: 'entries', kind: 'upsert', id: entry.id, value: entry })
      for (const goal of extraGoals) nextPending = queueMutation(nextPending, { table: 'goals', kind: 'upsert', id: goal.id, value: goal })
      await persist({ ...current, entries: [...current.entries, ...extraEntries], goals: [...current.goals, ...extraGoals], pending: nextPending, legacyImported: true })
    })
    setLegacyDataAvailable(false)
    await syncFromSupabase()
  }, [user?.id, loadedScope, store, persist, syncFromSupabase, enqueueLocal])

  // Load data on mount
  // 마운트 시 로컬 저장소에서 데이터 로드
  useEffect(() => {
    let cancelled = false
    const loadData = async () => {
      let loaded = false
      // Never let a previous account's snapshot back writes for this scope.
      snapshotRef.current = { entries: [], goals: [], pending: [] }
      setIsLoading(true)
      setLoadedScope(null)
      setSyncError(null)
      setEntries([])
      setGoals([])
      setPending([])
      blockedMutations.current = new Set()
      uncheckedEdits.current = new Set()
      showConflicts([])
      try {
        let snapshot: AccountSnapshot
        if (user) {
          snapshot = await readAccountData(store, user.id)
          const legacy = await readLegacyData(store)
          if (!cancelled) setLegacyDataAvailable(!snapshot.legacyImported && Boolean(legacy.entries.length || legacy.goals.length))
        } else {
          const legacy = await readLegacyData(store)
          snapshot = {
            entries: legacy.entries,
            goals: legacy.goals,
            pending: [],
          }
          if (!cancelled) setLegacyDataAvailable(false)
        }
        if (cancelled) return
        snapshot.pending ??= []
        snapshotRef.current = snapshot
        blockedMutations.current = new Set(snapshot.conflicts)
        uncheckedEdits.current = new Set(snapshot.pending.filter(isEdit).map(conflictKey))
        setEntries(snapshot.entries)
        setGoals(snapshot.goals)
        setPending(snapshot.pending)
        loaded = true
      } catch (e) {
        if (!cancelled) setSyncError(i18n.t('sync.loadFailed', { message: errorMessage(e) }))
      } finally {
        if (!cancelled) {
          // A failed load stays unloaded so writes and sync are blocked and the stored data is not overwritten.
          if (loaded) setLoadedScope(scope)
          setIsLoading(false)
        }
      }
    }
    loadData()
    return () => { cancelled = true }
  }, [store, scope, showConflicts, loadAttempt])

  // After a failed read there is nothing to sync yet; read the device again.
  const retrySync = useCallback(async () => {
    if (loadedScope === scope) {
      // A tap during an automatic retry joins it.
      if (retryInFlight.current?.sync !== syncFromSupabase) {
        const current = { sync: syncFromSupabase, run: syncFromSupabase().finally(() => { if (retryInFlight.current === current) retryInFlight.current = null }) }
        retryInFlight.current = current
      }
      await retryInFlight.current.run
    } else if (!isLoading) setLoadAttempt(n => n + 1)
  }, [loadedScope, scope, isLoading, syncFromSupabase])

  // 로그인 상태가 생기면 원격 동기화 시도
  useEffect(() => {
    if (user && loadedScope === user.id) {
      syncFromSupabase()
    }
  }, [user?.id, loadedScope, syncFromSupabase])

  // 주기적으로 캐시 정리
  useEffect(() => {
    const interval = setInterval(() => {
      if (store.cleanExpiredCache) {
        store.cleanExpiredCache()
      }
    }, 5 * 60 * 1000) // Clean every 5 minutes

    return () => clearInterval(interval)
  }, [store])

  return {
    visibleEntries,
    visibleGoals,
    rawEntries: entries,
    rawGoals: goals,
    user,
    ready: loadedScope === scope,
    isLoading,
    syncError,
    syncRetryable: syncError !== null && syncError === networkError.current,
    conflicts,
    resolveConflicts,
    legacyDataAvailable,
    saveLocal,
    retrySync,
    importLegacyData,
  }
}
