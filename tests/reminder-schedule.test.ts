import { describe, expect, it } from 'vitest'
import { buildReminderPlan, resolveTone, resolveWeekendMode, type ReminderPlanInput } from '@/lib/reminderSchedule'

const base: ReminderPlanInput = { reminderTime: '09:00', remindersPerDay: 3, weekendMode: 'same', progressAlerts: false }

// Count how many reminders fire on a given expo weekday (1 = Sunday).
const firesOn = (plan: ReturnType<typeof buildReminderPlan>, weekday: number) =>
  plan.filter(p => p.kind === 'reminder' && (p.weekday === undefined || p.weekday === weekday)).length

describe('buildReminderPlan', () => {
  it('keeps the old spacing and fires every day when weekends are the same', () => {
    const plan = buildReminderPlan(base)
    expect(plan.map(p => [p.hour, p.minute, p.weekday])).toEqual([[9, 0, undefined], [13, 0, undefined], [17, 0, undefined]])
    for (let d = 1; d <= 7; d++) expect(firesOn(plan, d)).toBe(3)
  })

  it('halves weekend reminders (rounded up) for "fewer"', () => {
    const plan = buildReminderPlan({ ...base, weekendMode: 'fewer' })
    expect(firesOn(plan, 1)).toBe(2) // Sunday
    expect(firesOn(plan, 7)).toBe(2) // Saturday
    expect(firesOn(plan, 2)).toBe(3) // Monday
    expect(firesOn(plan, 6)).toBe(3) // Friday
  })

  it('skips Saturday and Sunday entirely for "none"', () => {
    const plan = buildReminderPlan({ ...base, weekendMode: 'none' })
    expect(firesOn(plan, 1)).toBe(0)
    expect(firesOn(plan, 7)).toBe(0)
    for (let d = 2; d <= 6; d++) expect(firesOn(plan, d)).toBe(3)
  })

  it('plans nothing for zero reminders but still adds the weekly progress note', () => {
    expect(buildReminderPlan({ ...base, remindersPerDay: 0 })).toEqual([])
    expect(buildReminderPlan({ ...base, remindersPerDay: 0, progressAlerts: true })).toEqual([
      { id: 'progress:weekly', kind: 'progress', slot: 0, weekday: 1, hour: 20, minute: 0 },
    ])
  })

  it('stays within the pending-notification budget and uses unique ids', () => {
    for (const weekendMode of ['same', 'fewer', 'none'] as const) {
      const plan = buildReminderPlan({ ...base, remindersPerDay: 10, weekendMode, progressAlerts: true })
      expect(plan.length).toBeLessThanOrEqual(51)
      expect(new Set(plan.map(p => p.id)).size).toBe(plan.length)
    }
    expect(buildReminderPlan({ ...base, remindersPerDay: 99 }).length).toBe(10)
  })

  it('wraps past midnight and falls back on a bad stored time', () => {
    const late = buildReminderPlan({ ...base, reminderTime: '21:30', remindersPerDay: 2 })
    expect(late.map(p => [p.hour, p.minute])).toEqual([[21, 30], [3, 30]])
    expect(buildReminderPlan({ ...base, reminderTime: 'oops', remindersPerDay: 1 })[0]).toMatchObject({ hour: 9, minute: 0 })
  })
})

describe('stored preference parsing', () => {
  it('falls back to the current behaviour for unknown values', () => {
    expect(resolveTone(null)).toBe('gentle')
    expect(resolveTone('loud')).toBe('gentle')
    expect(resolveTone('tough')).toBe('tough')
    expect(resolveWeekendMode(null)).toBe('same')
    expect(resolveWeekendMode('weekday')).toBe('same')
    expect(resolveWeekendMode('none')).toBe('none')
  })
})
