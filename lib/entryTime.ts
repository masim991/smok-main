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
