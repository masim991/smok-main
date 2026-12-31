import type { SmokeEntry } from '@/lib/dataTypes'
import { hasTime } from '@/lib/recordMetrics'

// Top (at most 3) hours by cigarettes over the last 30 days as "HH:00"; morning/noon/evening when there is no data.
export function peakHours(entries: SmokeEntry[], now: Date = new Date()): string[] {
  const counts = Array(24).fill(0)
  try {
    const since = new Date(now)
    since.setDate(since.getDate() - 30)
    entries.forEach(e => {
      const d = new Date(e.date)
      if (d >= since && hasTime(e.date)) {
        counts[d.getHours()] += e.count
      }
    })
  } catch {}
  const ranked = counts
    .map((v, i) => ({ h: i, v }))
    .sort((a, b) => b.v - a.v)
    .filter(x => x.v > 0)
    .slice(0, 3)
  if (ranked.length === 0) {
    return ['09:00', '12:00', '18:00']
  }
  return ranked.map(x => `${String(x.h).padStart(2, '0')}:00`)
}
