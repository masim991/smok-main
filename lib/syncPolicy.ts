export type SyncTable = 'entries' | 'goals'
export type PendingMutation<T extends { id: string }> = {
  table: SyncTable
  kind: 'upsert' | 'delete'
  id: string
  value?: T
  // Recomputed by the app, not edited by the user: it may update the account's copy but never recreate a deleted one.
  derived?: boolean
  // The record before the first unsent edit. While the account still holds it, sending the edit overwrites nobody.
  base?: T
}

export function accountDataKey(userId: string): string {
  return `@SmokeTracker:account:${encodeURIComponent(userId)}:data:v1`
}

// A record that differs from the account copy, or is missing there (server null), until the user picks a side.
export type RemoteConflict<T extends { id: string }> = { table: SyncTable; id: string; server: T | null }
export const conflictKey = (item: { table: SyncTable; id: string }) => `${item.table}:${item.id}`

// Keep the latest local intent for an ID. Retrying an upsert uses the same stable ID.
export function queueMutation<T extends { id: string }>(pending: PendingMutation<T>[], mutation: PendingMutation<T>) {
  const earlier = pending.find(item => item.table === mutation.table && item.id === mutation.id)
  // An unsent edit (or a new goal) still has to be sent in full.
  const next = earlier
    // Putting a deleted record back is a new upload, whatever the account holds now.
    ? { ...mutation, base: earlier.kind === 'delete' ? undefined : earlier.base, derived: mutation.derived && earlier.derived }
    : mutation
  return [...pending.filter(item => item !== earlier), next]
}

// The server spells the same instant differently ("+00:00", trimmed fraction), so these are compared as instants.
const DATE_KEYS = new Set(['date', 'startDate', 'completedAt'])
const instant = (value: unknown) => (typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? Date.parse(value) : value)

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value)
      .filter(([, item]) => item !== null && item !== undefined)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => [key, DATE_KEYS.has(key) ? instant(item) : canonical(item)]))
  }
  return value
}

export const sameRecord = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))

export function reconcileRemote<T extends { id: string }>(
  local: readonly T[],
  remote: readonly T[],
  pending: readonly PendingMutation<T>[],
  table: SyncTable,
  // True when a difference is not a conflicting edit. The local value is kept and a queued upsert is still sent.
  mayDiffer: (local: T, server: T, derived: boolean) => boolean = () => false,
  // Conflicts the user has not settled yet. A later queued upsert must not settle them silently.
  unsettled: ReadonlySet<string> = new Set(),
): { records: T[]; conflicts: string[]; acknowledged: string[] } {
  const remoteById = new Map(remote.map(item => [item.id, item]))
  const pendingById = new Map(pending.filter(item => item.table === table).map(item => [item.id, item]))
  const records: T[] = []
  const conflicts: string[] = []
  const acknowledged: string[] = []

  for (const item of local) {
    const operation = pendingById.get(item.id)
    if (operation?.kind === 'delete') continue
    const server = remoteById.get(item.id)
    if (!server) {
      records.push(item)
      // With a `base` the record was on the account before this edit, so it was deleted there. Without any queued write it may also be an unsynced legacy record.
      if (!operation || operation.derived || operation.base || unsettled.has(`${table}:${item.id}`)) conflicts.push(item.id)
      continue
    }
    records.push(item)
    if (!sameRecord(item, server)) {
      const base = unsettled.has(`${table}:${item.id}`) ? undefined : operation?.base
      const untouched = !!base && (sameRecord(base, server) || mayDiffer(base, server, false))
      if (!untouched && !mayDiffer(item, server, !!operation?.derived)) conflicts.push(item.id)
    }
    else if (operation?.kind === 'upsert') acknowledged.push(item.id)
    remoteById.delete(item.id)
  }

  for (const [id, item] of remoteById) {
    if (pendingById.get(id)?.kind === 'delete') continue
    records.push(item)
  }
  for (const operation of pendingById.values()) {
    if (operation.kind === 'delete' && !remote.some(item => item.id === operation.id)) acknowledged.push(operation.id)
  }
  return { records, conflicts, acknowledged }
}
