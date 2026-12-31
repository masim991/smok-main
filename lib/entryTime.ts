import { entryDate, hasTime } from '@/lib/recordMetrics'

export type PickedTime = { hour: number; minute: number }

// When a log on `day` (YYYY-MM-DD, local) is saved. Without a picked time: now for today, the current hour for a past day.
// Never later than now.
export function entryInstant(day: string, now: Date, picked: PickedTime | null): Date {
  const [y, m, d] = day.split('-').map(Number)
  const today = y === now.getFullYear() && m === now.getMonth() + 1 && d === now.getDate()
  if (!picked && today) return now
  const { hour, minute } = picked ?? { hour: now.getHours(), minute: 0 }
  const at = new Date(y, m - 1, d, hour, minute)
  return at > now ? now : at
}

// Day and time of a log; only the day when no time was saved.
export const whenText = (date: string, language: string, weekday?: 'short') =>
  entryDate(date).toLocaleString(language, { month: 'long', day: 'numeric', weekday, ...(hasTime(date) ? { hour: 'numeric', minute: '2-digit' } as const : {}) })

// "18:00" as the language writes it, like every other time in the app.
export const clockText = (time: string, language: string) =>
  new Date(`2000-01-01T${time}:00`).toLocaleTimeString(language, { hour: 'numeric', minute: '2-digit' })
