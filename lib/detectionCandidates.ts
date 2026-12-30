// Detection candidates: stays the app thinks may have been a cigarette, kept per account until the user
// confirms (recorded) or rejects (deleted) them. Unconfirmed candidates expire after 24 hours; in auto mode nobody has to
// confirm, so a stay is recorded however late the app is opened.

export type DetectionSource = 'stay' | 'zone' | 'legacy'
export type DetectionMode = 'off' | 'confirm' | 'auto'

export type DetectionCandidate = {
  id: string
  detectedAt: string
  source: DetectionSource
  note: string
  count: number
  // One candidate per stay: a second report of the same stay is ignored.
  stayKey: string
}

// Written by the background task; owner is the signed-in user id at detection time (null when signed out).
export type DetectionEvent = { key: string; owner: string | null; at: string; stayKey: string }

export const CANDIDATE_TTL_MS = 24 * 60 * 60 * 1000
export const DETECTION_EVENTS_KEY = 'stay_monitor_pending_events'
export const DETECTION_OWNER_KEY = 'stay_monitor_owner'
export const DETECTION_MODE_KEY = 'detectionMode'
// Old boolean setting; read for migration only and never deleted.
export const LEGACY_AUTO_COUNT_KEY = 'geofenceAutoCount'
export const STAY_NOTE = '[#geofence] dwell'

export const candidatesKey = (userId: string) => `@SmokeTracker:detectionCandidates:${encodeURIComponent(userId)}`

export const newCandidateId = (now: number) => `${now}-${Math.random().toString(36).slice(2, 10)}`

// Same stay → same id → same entry id, so an event that reappears (cross-process race, crash before the
// runtime flag is saved, possibly with a newer `at`) cannot be recorded twice: addEntry ignores a repeated id.
// Built from the key only; its trailing number is the stay start.
export function stableCandidateId(stayKey: string): string {
  let h = 5381
  for (let i = 0; i < stayKey.length; i += 1) h = ((h * 33) ^ stayKey.charCodeAt(i)) >>> 0
  return `${stayKey.match(/(\d+)$/)?.[1] ?? 0}-${h.toString(36)}`
}

export function resolveDetectionMode(saved: string | null, legacyAutoCount: string | null): DetectionMode {
  if (saved === 'off' || saved === 'confirm' || saved === 'auto') return saved
  if (legacyAutoCount === 'true') return 'auto'
  if (legacyAutoCount === 'false') return 'off'
  return 'confirm'
}


// Legacy candidates have no real time and may be duplicated by an interrupted migration, so they always wait for the user.
export const autoAccepts = (mode: DetectionMode, candidate: DetectionCandidate) => mode === 'auto' && candidate.source !== 'legacy'

export function addCandidate(list: DetectionCandidate[], candidate: DetectionCandidate): DetectionCandidate[] {
  return list.some(c => c.stayKey === candidate.stayKey) ? list : [...list, candidate]
}

const isExpired = (iso: string, now: number) => {
  const at = Date.parse(iso)
  return !Number.isFinite(at) || now - at >= CANDIDATE_TTL_MS
}

export function expireCandidates(list: DetectionCandidate[], now: number, mode: DetectionMode = 'confirm'): DetectionCandidate[] {
  return list.filter(c => !isExpired(c.detectedAt, now) || (autoAccepts(mode, c) && Number.isFinite(Date.parse(c.detectedAt))))
}

export function takeCandidate(list: DetectionCandidate[], id: string): { list: DetectionCandidate[]; taken?: DetectionCandidate } {
  const taken = list.find(c => c.id === id)
  return { list: taken ? list.filter(c => c.id !== id) : list, taken }
}

// mine: this owner's live events, in auto mode also the old ones. done: every event key to remove (mine, ownerless, expired).
// Other owners' live events are left for them.
export function splitEvents(events: DetectionEvent[], owner: string, now: number, mode: DetectionMode = 'confirm'): { mine: DetectionEvent[]; done: string[] } {
  const mine: DetectionEvent[] = []
  const done: string[] = []
  for (const e of events) {
    const keepOld = mode === 'auto' && e.owner === owner && Number.isFinite(Date.parse(e.at))
    if ((isExpired(e.at, now) && !keepOld) || !e.owner) { done.push(e.key); continue }
    if (e.owner === owner) { mine.push(e); done.push(e.key) }
  }
  return { mine, done }
}

// Apply to a fresh read: events the background added during processing survive.
export function removeEvents(latest: DetectionEvent[], done: string[]): DetectionEvent[] {
  const handled = new Set(done)
  return latest.filter(e => !handled.has(e.key))
}

export function parseEvents(raw: string | null): DetectionEvent[] {
  try {
    const value = JSON.parse(raw ?? '[]')
    return Array.isArray(value) ? value.filter(e => e && typeof e.key === 'string' && typeof e.at === 'string' && typeof e.stayKey === 'string') : []
  } catch {
    return []
  }
}

export function parseCandidates(raw: string | null): DetectionCandidate[] {
  try {
    const value = JSON.parse(raw ?? '[]')
    return Array.isArray(value) ? value.filter(c => c && typeof c.id === 'string' && typeof c.detectedAt === 'string' && typeof c.stayKey === 'string' && Number.isFinite(c.count)) : []
  } catch {
    return []
  }
}

export function eventCandidate(event: DetectionEvent): DetectionCandidate {
  return { id: stableCandidateId(event.key), detectedAt: event.at, source: 'stay', note: STAY_NOTE, count: 1, stayKey: event.stayKey }
}

// The old global count has no owner or time. It becomes one confirm-only candidate dated at migration.
// The key is unique per migration: a crash between saving and subtracting yields a rejectable duplicate, never a loss.
export function legacyCandidate(count: number, now: number): DetectionCandidate {
  return { id: newCandidateId(now), detectedAt: new Date(now).toISOString(), source: 'legacy', note: STAY_NOTE, count, stayKey: `legacy:${now}` }
}

// Background side: one event per stay, keyed by owner and stay start, so a repeated run cannot add it twice.
export function appendStayEvent(events: DetectionEvent[], owner: string, stayStart: number, at: number): DetectionEvent[] {
  const stayKey = `stay:${stayStart}`
  const key = `${owner}:${stayKey}`
  return events.some(e => e.key === key) ? events : [...events, { key, owner, at: new Date(at).toISOString(), stayKey }]
}
