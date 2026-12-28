// Pure planning for motivational reminders; LocalNotifications turns the plan into scheduled notifications.
export type NotificationTone = 'gentle' | 'firm' | 'tough'
export type WeekendReminderMode = 'same' | 'fewer' | 'none'

export const NOTIFICATION_TONE_KEY = 'notificationTone'
export const WEEKEND_REMINDER_MODE_KEY = 'weekendReminderMode'
export const PROGRESS_ALERTS_KEY = 'progressAlertsEnabled'

export function resolveTone(raw: string | null): NotificationTone {
  return raw === 'firm' || raw === 'tough' ? raw : 'gentle'
}

export function resolveWeekendMode(raw: string | null): WeekendReminderMode {
  return raw === 'fewer' || raw === 'none' ? raw : 'same'
}

export type ReminderPlanInput = {
  reminderTime: string
  remindersPerDay: number
  weekendMode: WeekendReminderMode
  progressAlerts: boolean
}

// weekday follows expo-notifications: 1 = Sunday ... 7 = Saturday. No weekday means every day.
export type PlannedReminder = {
  id: string
  kind: 'reminder' | 'progress'
  slot: number
  hour: number
  minute: number
  weekday?: number
}

// Reminders under the earlier prefix 'reminder:' could ring at night; the migration at app start replaces them.
export const REMINDER_ID_PREFIX = 'reminder2:'
export const PROGRESS_ID_PREFIX = 'progress:'
const WEEKDAYS = [2, 3, 4, 5, 6]
const LAST_HOUR = 22
const PROGRESS_AT = { weekday: 1, hour: 20, minute: 0 }

function parseTime(value: string) {
  const [h, m] = value.split(':').map(Number)
  return { hour: Number.isInteger(h) && h >= 0 && h < 24 ? h : 9, minute: Number.isInteger(m) && m >= 0 && m < 60 ? m : 0 }
}

// Slots are floor(12 / n) hours apart, closer when the evening is near, and never at night: a late first time
// can leave fewer than asked for, one an hour until LAST_HOUR.
// A slot that also runs on weekends is one daily trigger; a weekday-only slot is five weekly triggers.
// Worst case is 10 slots x 5 weekdays + 1 progress = 51, below iOS's 64 pending notifications even with 3 smart reminders.
export function buildReminderPlan(input: ReminderPlanInput): PlannedReminder[] {
  const { hour, minute } = parseTime(input.reminderTime)
  const hoursLeft = Math.max(0, Math.floor(LAST_HOUR - hour - minute / 60))
  const n = Math.max(0, Math.min(10, hoursLeft + 1, Math.floor(input.remindersPerDay)))
  const interval = n > 1 ? Math.min(Math.floor(12 / n), Math.floor(hoursLeft / (n - 1))) : 0
  const weekendSlots = input.weekendMode === 'same' ? n : input.weekendMode === 'fewer' ? Math.ceil(n / 2) : 0
  const plan: PlannedReminder[] = []
  for (let slot = 0; slot < n; slot++) {
    const h = hour + slot * interval
    if (slot < weekendSlots) {
      plan.push({ id: `${REMINDER_ID_PREFIX}${slot}:daily`, kind: 'reminder', slot, hour: h, minute })
    } else {
      for (const weekday of WEEKDAYS) {
        plan.push({ id: `${REMINDER_ID_PREFIX}${slot}:w${weekday}`, kind: 'reminder', slot, hour: h, minute, weekday })
      }
    }
  }
  if (input.progressAlerts) {
    plan.push({ id: `${PROGRESS_ID_PREFIX}weekly`, kind: 'progress', slot: 0, ...PROGRESS_AT })
  }
  return plan
}

// The clock times ("HH:MM") the plan above rings at, for the settings screen.
export function reminderTimes(input: Omit<ReminderPlanInput, 'progressAlerts'>) {
  const slots = buildReminderPlan({ ...input, progressAlerts: false }).filter(p => p.weekday === undefined || p.weekday === WEEKDAYS[0])
  const times = (list: PlannedReminder[]) => list.map(p => [p.hour, p.minute].map(v => String(v).padStart(2, '0')).join(':'))
  return { weekday: times(slots), weekend: times(slots.filter(p => p.weekday === undefined)) }
}
