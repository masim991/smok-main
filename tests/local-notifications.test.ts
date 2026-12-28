import { beforeEach, describe, expect, it, vi } from 'vitest'

type Req = { identifier: string; trigger: Record<string, unknown> }
const mocks = vi.hoisted(() => ({
  os: 'ios',
  scheduled: [] as { identifier: string; trigger: Record<string, unknown> | null }[],
}))

vi.mock('react-native', () => ({ Platform: { get OS() { return mocks.os } } }))
vi.mock('@/i18n', () => ({
  default: { t: (key: string, opts?: { returnObjects?: boolean }) => (opts?.returnObjects ? [`${key}#0`, `${key}#1`] : key) },
}))
vi.mock('expo-notifications', () => ({
  setNotificationHandler: () => {},
  setNotificationChannelAsync: vi.fn(async () => null),
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', WEEKLY: 'weekly', TIME_INTERVAL: 'timeInterval' },
  scheduleNotificationAsync: vi.fn(async (req: Req & { content: unknown }) => {
    mocks.scheduled.push({ identifier: req.identifier, trigger: req.trigger })
    return req.identifier
  }),
  getAllScheduledNotificationsAsync: vi.fn(async () => mocks.scheduled.map(s => ({ ...s }))),
  cancelScheduledNotificationAsync: vi.fn(async (id: string) => {
    mocks.scheduled = mocks.scheduled.filter(s => s.identifier !== id)
  }),
}))

import * as Notifications from 'expo-notifications'
import { notificationService } from '@/components/services/notifications/LocalNotifications'

const settings = { enabled: true, reminderTime: '09:00', remindersPerDay: 2, tone: 'firm' as const, weekendMode: 'none' as const, progressAlerts: true }
const ids = () => mocks.scheduled.map(s => s.identifier).sort()

beforeEach(() => {
  mocks.os = 'ios'
  mocks.scheduled = []
  vi.clearAllMocks()
})

describe('notification scheduling', () => {
  it('schedules weekday-only reminders as weekly triggers plus the Sunday progress note', async () => {
    await notificationService.scheduleMotivationalReminders(settings)
    expect(mocks.scheduled).toHaveLength(2 * 5 + 1)
    const weekdays = new Set(mocks.scheduled.filter(s => s.identifier.startsWith('reminder2:')).map(s => s.trigger?.weekday))
    expect([...weekdays].sort()).toEqual([2, 3, 4, 5, 6])
    expect(mocks.scheduled.find(s => s.identifier === 'progress:weekly')?.trigger).toEqual({ type: 'weekly', weekday: 1, hour: 20, minute: 0 })
    const bodies = vi.mocked(Notifications.scheduleNotificationAsync).mock.calls.map(c => (c[0].content as { body: string }).body)
    expect(bodies).toContain('notifications.messagesFirm#0')
  })

  it('replaces reminders without touching smart reminders, and smart without touching reminders', async () => {
    await notificationService.scheduleSmartReminders(['08:00', '20:00'])
    await notificationService.scheduleMotivationalReminders({ ...settings, weekendMode: 'same', progressAlerts: false })
    expect(ids()).toEqual(['reminder2:0:daily', 'reminder2:1:daily', 'smart:08:00', 'smart:20:00'])

    await notificationService.scheduleSmartReminders(['07:00'])
    expect(ids()).toEqual(['reminder2:0:daily', 'reminder2:1:daily', 'smart:07:00'])

    await notificationService.cancelReminders()
    expect(ids()).toEqual(['smart:07:00'])
    await notificationService.cancelSmartReminders()
    expect(ids()).toEqual([])
  })

  it('runs overlapping schedule calls in order so only the last plan remains', async () => {
    // Without the queue both cancels finish before either schedule, leaving reminder:3:* from the first call.
    await Promise.all([
      notificationService.scheduleMotivationalReminders({ ...settings, remindersPerDay: 4, weekendMode: 'same', progressAlerts: false }),
      notificationService.scheduleMotivationalReminders({ ...settings, remindersPerDay: 3, weekendMode: 'same', progressAlerts: false }),
    ])
    expect(ids()).toEqual(['reminder2:0:daily', 'reminder2:1:daily', 'reminder2:2:daily'])

    await Promise.all([
      notificationService.scheduleMotivationalReminders({ ...settings, remindersPerDay: 1, weekendMode: 'same', progressAlerts: false }),
      notificationService.scheduleMotivationalReminders({ ...settings, remindersPerDay: 1, weekendMode: 'none', progressAlerts: false }),
    ])
    expect(ids()).toEqual(['reminder2:0:w2', 'reminder2:0:w3', 'reminder2:0:w4', 'reminder2:0:w5', 'reminder2:0:w6'])
  })

  it('keeps going after a failed run', async () => {
    vi.mocked(Notifications.scheduleNotificationAsync).mockRejectedValueOnce(new Error('denied'))
    await expect(notificationService.scheduleMotivationalReminders({ ...settings, weekendMode: 'same' })).rejects.toThrow('denied')
    await notificationService.scheduleSmartReminders(['08:00'])
    expect(ids()).toContain('smart:08:00')
  })

  it('clears reminders of the earlier plan, which Android reports without a repeat flag', async () => {
    mocks.scheduled = [
      { identifier: 'reminder:1:daily', trigger: { type: 'daily', hour: 1, minute: 0 } },
      { identifier: 'reminder:2:w2', trigger: { type: 'weekly', weekday: 2, hour: 5, minute: 0 } },
      { identifier: 'smart:08:00', trigger: { type: 'daily', hour: 8, minute: 0 } },
    ]
    await expect(notificationService.cancelLegacyReminders()).resolves.toBe(2)
    await expect(notificationService.smartReminderTimes()).resolves.toEqual(['08:00'])
  })

  it('leaves older unprefixed reminders to the one-time legacy cleanup', async () => {
    mocks.scheduled = [
      { identifier: 'legacy-reminder', trigger: { type: 'calendar', hour: 9, minute: 0, repeats: true } },
      { identifier: 'legacy-smart', trigger: { type: 'calendar', hour: 20, minute: 0, repeats: true } },
      { identifier: 'goal-uuid', trigger: { type: 'timeInterval', seconds: 2, repeats: false } },
      { identifier: 'stay-now', trigger: null },
    ]
    // Turning smart reminders off must not take the user's old motivational reminders with it.
    await notificationService.cancelSmartReminders()
    expect(ids()).toEqual(['goal-uuid', 'legacy-reminder', 'legacy-smart', 'stay-now'])

    await expect(notificationService.cancelLegacyReminders()).resolves.toBe(2)
    expect(ids()).toEqual(['goal-uuid', 'stay-now'])
    await expect(notificationService.cancelLegacyReminders()).resolves.toBe(0)
  })

  it('creates the Android channel and files every notification under it', async () => {
    mocks.os = 'android'
    await notificationService.scheduleSmartReminders(['08:00'])
    await notificationService.scheduleEncouragementNotification('near', 0)
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith('default', expect.objectContaining({ importance: 6 }))
    expect(mocks.scheduled.map(s => s.trigger)).toEqual([
      { type: 'daily', hour: 8, minute: 0, channelId: 'default' },
      { channelId: 'default' },
    ])
  })

  it('sends an immediate notification without a zero-second interval', async () => {
    await notificationService.scheduleEncouragementNotification('near', 0)
    expect(mocks.scheduled[0].trigger).toBeNull()
  })

  it('does nothing on the web', async () => {
    mocks.os = 'web'
    await notificationService.scheduleMotivationalReminders(settings)
    await notificationService.scheduleSmartReminders(['08:00'])
    await notificationService.cancelReminders()
    await expect(notificationService.cancelLegacyReminders()).resolves.toBe(0)
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled()
    expect(Notifications.getAllScheduledNotificationsAsync).not.toHaveBeenCalled()
  })
})
