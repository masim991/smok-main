export type SyncTable = 'entries' | 'goals'
export type PendingMutation<T extends { id: string }> = {
  table: SyncTable
  kind: 'upsert' | 'delete'
  id: string
  value?: T
}

export function accountDataKey(userId: string): string {
  return `@SmokeTracker:account:${encodeURIComponent(userId)}:data:v1`
}

// Keep the latest local intent for an ID. Retrying an upsert uses the same stable ID.
export function queueMutation<T extends { id: string }>(pending: PendingMutation<T>[], mutation: PendingMutation<T>) {
  return [...pending.filter(item => item.table !== mutation.table || item.id !== mutation.id), mutation]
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
  mayDiffer: (local: T, server: T) => boolean = () => false,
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
      if (!operation) conflicts.push(item.id) // A remote deletion cannot be distinguished from an unsynced legacy record.
      continue
    }
    records.push(item)
    if (!sameRecord(item, server)) { if (!mayDiffer(item, server)) conflicts.push(item.id) }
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
