import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { type IStorage } from "@/components/services/storage/Storage"
import { localMemoryStorage } from "@/components/services/storage/LocalMemoryStorage"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import { queueMutation, reconcileRemote, type PendingMutation } from "@/lib/syncPolicy"
import { fetchAll } from "@/lib/fetchAll"
import { errorMessage } from "@/lib/errorMessage"
import { onlyProgressDiffers } from "@/lib/goalUpdates"
import i18n from "i18next"
import { entryToRemote, goalToRemote, remoteToGoal } from "@/lib/remoteRecords"
import { readAccountData, readLegacyData, writeAccountData, type AccountMutation, type AccountSnapshot } from "@/lib/accountStorage"
import type { Goal, SmokeEntry } from "@/lib/dataTypes"

// The signed-in account's local snapshot, its write queues and Supabase sync. Moved verbatim from DataProvider.
// visible* are scope-checked and are what screens may read; raw* are the unchecked state, used only where
// DataProvider used them before the split (completeGoal title lookup, goal progress pass and its effect).
export function useAccountStore(storage?: IStorage) {
  const store = storage ?? localMemoryStorage
  const [entries, setEntries] = useState<SmokeEntry[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [pending, setPending] = useState<AccountMutation[]>([])
  const [syncError, setSyncError] = useState<string | null>(null)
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
  const snapshotRef = useRef<AccountSnapshot>({ entries: [], goals: [], pending: [] })
  const writeQueue = useRef(Promise.resolve())
  const localQueue = useRef(Promise.resolve())
  const flushInFlight = useRef<Promise<void> | null>(null)
  const blockedMutations = useRef(new Set<string>())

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

  const flushPending = useCallback(async () => {
    if (!user) return
    if (flushInFlight.current) return flushInFlight.current
    const userId = user.id
    const task = (async () => {
      const attempted = new Set<AccountMutation>()
      while (true) {
        const operation = snapshotRef.current.pending.find(item => !attempted.has(item))
        if (!operation || scopeRef.current !== userId) break
        attempted.add(operation)
        if (blockedMutations.current.has(`${operation.table}:${operation.id}`)) continue
        try {
          const query = supabase.from(operation.table)
          let result: { error: { message: string } | null }
          if (operation.kind === 'delete') {
            result = await query.delete().eq('user_id', userId).eq('id', operation.id)
          } else if (operation.table === 'entries') {
            result = await query.upsert(entryToRemote(operation.value as SmokeEntry, userId))
          } else {
            result = await query.upsert(goalToRemote(operation.value as Goal, userId))
          }
          if (result.error) throw result.error
          await enqueueLocal(async () => {
            const current = snapshotRef.current
            if (current.pending.includes(operation)) {
              await persist({ ...current, pending: current.pending.filter(item => item !== operation) })
            }
          })
        } catch (error) {
          setSyncError(i18n.t('sync.uploadFailed', { message: errorMessage(error) }))
        }
      }
    })()
    flushInFlight.current = task
    try { await task } finally { flushInFlight.current = null }
  }, [persist, user?.id, enqueueLocal])

  // Remote data is merged conservatively; local-only and conflicting rows are never overwritten.
  const syncFromSupabase = useCallback(async () => {
    if (!user || loadedScope !== user.id) return
    const userId = user.id
    try {
      const remoteEntries = await fetchAll<SmokeEntry>((from, to) => supabase.from('entries')
        .select('id,date,count,notes').eq('user_id', userId).order('id').range(from, to))
      const remoteGoals = await fetchAll<any>((from, to) => supabase.from('goals')
        .select('id,type,target,start_date,status,current_value,title,description,completed_at,difficulty,icon,red_mean_title,red_mean_description')
        .eq('user_id', userId).order('id').range(from, to))
      if (scopeRef.current !== userId) return
      await enqueueLocal(async () => {
        if (scopeRef.current !== userId) return
        const local = snapshotRef.current
        const mergedEntries = reconcileRemote(local.entries, remoteEntries, local.pending as PendingMutation<SmokeEntry>[], 'entries')
        const mergedGoals = reconcileRemote(local.goals, remoteGoals.map(remoteToGoal), local.pending as PendingMutation<Goal>[], 'goals', onlyProgressDiffers)
        const acknowledged = new Set([...mergedEntries.acknowledged.map(id => `entries:${id}`), ...mergedGoals.acknowledged.map(id => `goals:${id}`)])
        const next: AccountSnapshot = {
          entries: mergedEntries.records, goals: mergedGoals.records,
          pending: local.pending.filter(item => !acknowledged.has(`${item.table}:${item.id}`)),
          legacyImported: local.legacyImported,
        }
        const blocked = new Set([...mergedEntries.conflicts.map(id => `entries:${id}`), ...mergedGoals.conflicts.map(id => `goals:${id}`)])
        blockedMutations.current = blocked
        await persist(next)
        setSyncError(blocked.size ? i18n.t('sync.conflicts', { count: blocked.size }) : null)
      })
      await flushPending()
    } catch (error) {
      setSyncError(i18n.t('sync.downloadFailed', { message: errorMessage(error) }))
    }
  }, [user?.id, loadedScope, persist, flushPending, enqueueLocal])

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
      if (user) for (const mutation of operations) nextPending = queueMutation(nextPending, mutation)
      await persist({ ...current, entries: entriesAfter, goals: goalsAfter, pending: nextPending })
      return operations.length > 0
    }).catch(error => {
      setSyncError(i18n.t('sync.saveFailed', { message: errorMessage(error) }))
      throw error
    })
    if (user && changed) await flushPending()
  }, [loadedScope, scope, user?.id, persist, flushPending, enqueueLocal])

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
  }, [store, scope])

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
    legacyDataAvailable,
    saveLocal,
    retrySync: syncFromSupabase,
    importLegacyData,
  }
}
