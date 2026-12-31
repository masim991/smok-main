import { hasTime, type DatedEntry } from './recordMetrics'

// The newest log. Old records hold only a day; that day is kept, but no time is made up for it.
export function lastEntry(entries: readonly DatedEntry[]): { at: Date; timed: boolean } | null {
  let last: { at: Date; timed: boolean } | null = null
  for (const { date } of entries) {
    const timed = hasTime(date)
    const at = new Date(timed ? date : `${date}T00:00:00`)
    if (!Number.isNaN(at.getTime()) && (!last || at > last.at)) last = { at, timed }
  }
  return last
}
