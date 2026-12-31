import { parseTags } from './entryNotes'
import { dailyCounts, hasTime, localDayKey, type DatedEntry } from './recordMetrics'

const day = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const shifted = (date: Date, offset: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset)

export function historyStats(entries: readonly DatedEntry[], now: Date) {
  const counts = dailyCounts(entries)
  if (counts.size === 0) return { total: 0, average: null, trend: null, streak: 0, smokeFreeDays: 0, trackedDays: 0, smokingDays: 0 }
  const today = day(now)
  const firstKey = [...counts.keys()].sort()[0]
  const first = new Date(`${firstKey}T12:00:00`)
  let trackedDays = 0
  let smokeFreeDays = 0
  let smokingDays = 0
  let beforeToday = 0
  for (let current = day(first); current <= today; current = shifted(current, 1)) {
    const cigarettes = counts.get(localDayKey(current)) ?? 0
    if (current < today) {
      trackedDays++
      beforeToday += cigarettes
      if (cigarettes === 0) smokeFreeDays++
    }
    if (cigarettes > 0) smokingDays++
  }
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0)
  let streak = 0
  for (let current = shifted(today, -1); current >= day(first); current = shifted(current, -1)) {
    if ((counts.get(localDayKey(current)) ?? 0) > 0) break
    streak++
  }
  let recent = 0
  let previous = 0
  for (let offset = 1; offset <= 28; offset++) {
    const count = counts.get(localDayKey(shifted(today, -offset))) ?? 0
    if (offset <= 14) recent += count
    else previous += count
  }
  return {
    total,
    // Up to yesterday: today is not over, so it would pull the average down. null on the first day.
    average: trackedDays ? Math.round(beforeToday / trackedDays * 10) / 10 : null,
    // null: the first log came after the previous two weeks had begun, or nothing was logged in them.
    trend: previous > 0 && day(first) <= shifted(today, -28) ? Math.round((recent - previous) / previous * 1000) / 10 : null,
    streak, smokeFreeDays, trackedDays, smokingDays,
  }
}

export function monthBuckets(entries: readonly DatedEntry[]) {
  const buckets = new Map<string, number>()
  for (const [key, count] of dailyCounts(entries)) {
    const month = key.slice(0, 7)
    buckets.set(month, (buckets.get(month) ?? 0) + count)
  }
  return [...buckets].sort(([a], [b]) => a.localeCompare(b)).map(([date, cigarettes]) => ({ date, cigarettes }))
}

// The last months up to now, including months without a log, starting no earlier than the first log.
export function recentMonths(entries: readonly DatedEntry[], now: Date, length = 6) {
  const totals = new Map(monthBuckets(entries).map(item => [item.date, item.cigarettes]))
  const first = [...totals.keys()][0]
  return Array.from({ length }, (_, i) => localDayKey(new Date(now.getFullYear(), now.getMonth() - (length - 1 - i), 1)).slice(0, 7))
    .filter(month => first !== undefined && month >= first)
    .map(date => ({ date, cigarettes: totals.get(date) ?? 0 }))
}

// Eight three-hour blocks: 24 bars are too thin to read on a phone.
export function threeHourBlocks(hours: readonly number[]) {
  return Array.from({ length: 8 }, (_, i) => hours[i * 3] + hours[i * 3 + 1] + hours[i * 3 + 2])
}

export interface ReportEntry extends DatedEntry { notes?: string }

export function historyReports(entries: readonly ReportEntry[]) {
  const weekdays = Array<number>(7).fill(0)
  const hours = Array<number>(24).fill(0)
  let untimed = 0
  const counters = {
    emotion: new Map<string, number>(),
    context: new Map<string, number>(),
    place: new Map<string, number>(),
  }
  for (const entry of entries) {
    if (!Number.isFinite(entry.count)) continue
    const timed = hasTime(entry.date)
    const date = new Date(timed ? entry.date : `${entry.date}T00:00:00`)
    if (!Number.isNaN(date.getTime())) {
      weekdays[date.getDay()] += entry.count
      if (timed) hours[date.getHours()] += entry.count
      else untimed += entry.count
    }
    for (const { kind, value } of parseTags(entry.notes)) {
      counters[kind].set(value, (counters[kind].get(value) ?? 0) + entry.count)
    }
  }
  const top = (bucket: Map<string, number>) => [...bucket.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
  return { weekdays, hours, untimed, emotion: top(counters.emotion), context: top(counters.context), place: top(counters.place) }
}
