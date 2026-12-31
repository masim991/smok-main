import { DAILY_LIMIT_KEY } from '@/lib/goalTemplates'

// Stored entry timestamps are UTC instants. Calendar reports use the device's local day.
export interface DatedEntry { date: string; count: number }
export interface TrackedGoal {
  type: 'reduction' | 'smoke_free_days' | 'milestone' | 'streak'
  target: number
  startDate: string
  currentValue: number
  title?: string
  redMeanTitle?: string
}

const manualLegacyTitles = new Set([
  'REDUCE WEAKNESS', 'WEEKEND STRENGTH', 'PROFESSIONAL POWER', 'MORNING DISCIPLINE',
  '절반으로 줄이기', '주말 금연', '근무 중 금연', '아침 금연',
  'Cut in half', 'Smoke-free weekends', 'No smoking during work', 'No smoking in the morning',
  'Half Your Intake', 'Weekend Warrior',
])

export function isManualOnlyGoal(goal: TrackedGoal): boolean {
  return manualLegacyTitles.has(goal.redMeanTitle ?? '') || manualLegacyTitles.has(goal.title ?? '')
}

// Old reduction goals above 10 are percentages; a goal made with the daily limit picker is always a number of cigarettes.
function isPercentGoal(goal: TrackedGoal): boolean {
  return goal.type === 'reduction' && goal.target > 10 && goal.redMeanTitle !== DAILY_LIMIT_KEY
}

export function localDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

// Old records hold only a day (YYYY-MM-DD).
export const hasTime = (date: string) => !/^\d{4}-\d{2}-\d{2}$/.test(date)

// The moment of a log; one without a time counts from the start of its day here. `new Date` alone would take it as UTC midnight.
export const entryDate = (date: string) => new Date(hasTime(date) ? date : `${date}T00:00:00`)

export function entryDayKey(value: string): string | null {
  if (!hasTime(value)) return value
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : localDayKey(date)
}

export function dailyCounts(entries: readonly DatedEntry[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const entry of entries) {
    const key = entryDayKey(entry.date)
    if (key && Number.isFinite(entry.count)) counts.set(key, (counts.get(key) ?? 0) + entry.count)
  }
  return counts
}

export function entriesOnDay<T extends DatedEntry>(entries: readonly T[], day: Date): T[] {
  const key = localDayKey(day)
  return entries.filter(entry => entryDayKey(entry.date) === key)
}

export function weekSummary(entries: readonly DatedEntry[], now: Date) {
  const totals = dailyCounts(entries)
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay())
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return days.map((day, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    const key = localDayKey(date)
    return { day, date: key, cigarettes: totals.get(key) ?? 0 }
  })
}

// This week up to now against last week up to the same moment; null when nothing was logged by then
// last week, or the first log came after last week had begun.
export function weekToDateChange(entries: readonly DatedEntry[], now: Date): number | null {
  const at = (days: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds())
  const sum = (end: Date) => {
    const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - end.getDay())
    return entries.reduce((total, { date, count }) => {
      const when = entryDate(date)
      return when >= start && when <= end && Number.isFinite(count) ? total + count : total
    }, 0)
  }
  const last = sum(at(-7))
  const lastWeek = localDayKey(at(-7 - now.getDay()))
  return last > 0 && [...dailyCounts(entries).keys()].some(key => key <= lastWeek) ? sum(now) - last : null
}

// False when progress is not recomputed from entries: manual legacy goals and percentage targets (no stored baseline).
export function isDerivedProgress(goal: TrackedGoal): boolean {
  return !isManualOnlyGoal(goal) && !isPercentGoal(goal)
}

export function goalCurrent(goal: TrackedGoal, entries: readonly DatedEntry[], now: Date): number {
  if (!isDerivedProgress(goal)) return goal.currentValue
  const totals = dailyCounts(entries)
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const start = entryDayKey(goal.startDate)
  if (!start) return goal.currentValue
  if (goal.type === 'reduction') return Math.max(0, goal.target - (totals.get(localDayKey(today)) ?? 0))
  if (goal.type === 'smoke_free_days') {
    const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay())
    let count = 0
    for (const day = new Date(weekStart); day < today; day.setDate(day.getDate() + 1)) {
      const key = localDayKey(day)
      if (key >= start && (totals.get(key) ?? 0) === 0) count++
    }
    return count
  }
  let count = 0
  for (const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1); localDayKey(day) >= start; day.setDate(day.getDate() - 1)) {
    if ((totals.get(localDayKey(day)) ?? 0) !== 0) break
    count++
  }
  return count
}

export function goalProgress(goal: TrackedGoal, entries: readonly DatedEntry[], now: Date) {
  if (isManualOnlyGoal(goal)) return { current: goal.currentValue, target: goal.target, progress: 0 }
  const current = goalCurrent(goal, entries, now)
  const target = goal.target
  if (target <= 0) return { current, target, progress: 0 }
  if (goal.type === 'reduction' && !isPercentGoal(goal)) {
    const count = dailyCounts(entries).get(localDayKey(now)) ?? 0
    return { current, target, progress: count <= target ? 100 : 0 }
  }
  return { current, target, progress: Math.round(Math.min(100, Math.max(0, current / target * 100))) }
}

// How much of a daily cigarette limit is used today; null for goals that are not a daily limit.
// goalProgress reports 100 while under the limit, which reads as success, so screens show usage instead.
export function dailyLimitUsage(goal: TrackedGoal, entries: readonly DatedEntry[], now: Date) {
  if (goal.type !== 'reduction' || goal.target <= 0 || isPercentGoal(goal) || isManualOnlyGoal(goal)) return null
  const used = dailyCounts(entries).get(localDayKey(now)) ?? 0
  return { used, limit: goal.target, over: Math.max(0, used - goal.target), percent: Math.min(100, Math.round(used / goal.target * 100)) }
}
