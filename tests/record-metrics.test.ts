import { describe, expect, it } from 'vitest'
import { dailyLimitUsage, entriesOnDay, goalCurrent, isManualOnlyGoal, localDayKey, weekSummary, weekToDateChange } from '../lib/recordMetrics'

process.env.TZ = 'Asia/Seoul'

describe('local calendar metrics from UTC timestamps', () => {
  it('keeps adjacent UTC dates on their Korean calendar days', () => {
    const entries = [
      { date: '2026-10-13T05:00:00Z', count: 1 },
      { date: '2026-10-13T15:30:00Z', count: 2 },
    ]
    expect(localDayKey(new Date('2026-10-13T15:30:00Z'))).toBe('2026-10-14')
    expect(entriesOnDay(entries, new Date(2026, 9, 14))).toEqual([entries[1]])
  })

  it('keeps empty weeks at zero and never includes future days in completed smoke-free days', () => {
    const now = new Date(2026, 9, 14)
    expect(weekSummary([], now).map(day => day.cigarettes)).toEqual([0, 0, 0, 0, 0, 0, 0])
    expect(goalCurrent({ type: 'smoke_free_days', target: 7, startDate: '2026-10-11T00:00:00Z', currentValue: 0 }, [], now)).toBe(3)
  })

  it('counts only completed consecutive days for a streak', () => {
    const now = new Date(2026, 9, 14)
    const goal = { type: 'streak' as const, target: 7, startDate: '2026-10-10T00:00:00Z', currentValue: 0 }
    expect(goalCurrent(goal, [{ date: '2026-10-11T03:00:00Z', count: 1 }], now)).toBe(2)
  })

  it('keeps legacy schedule and baseline goals manual rather than inventing progress', () => {
    for (const title of ['REDUCE WEAKNESS', 'WEEKEND STRENGTH', 'PROFESSIONAL POWER', 'MORNING DISCIPLINE']) {
      const goal = { type: 'milestone' as const, target: 12, startDate: '2026-10-01T00:00:00Z', currentValue: 2, redMeanTitle: title }
      expect(isManualOnlyGoal(goal)).toBe(true)
      expect(goalCurrent(goal, [], new Date(2026, 9, 14))).toBe(2)
    }
  })
})

describe('dailyLimitUsage', () => {
  const now = new Date(2026, 11, 22, 12)
  const limit = { type: 'reduction' as const, target: 3, startDate: '2026-12-01', currentValue: 0 }
  const smoked = (count: number) => [{ date: new Date(2026, 11, 22, 9).toISOString(), count }]
  it('reports usage of the limit rather than success', () => {
    expect(dailyLimitUsage(limit, [], now)).toEqual({ used: 0, limit: 3, over: 0, percent: 0 })
    expect(dailyLimitUsage(limit, smoked(3), now)).toEqual({ used: 3, limit: 3, over: 0, percent: 100 })
    expect(dailyLimitUsage(limit, smoked(5), now)).toEqual({ used: 5, limit: 3, over: 2, percent: 100 })
  })
  it('ignores goals that are not a daily limit', () => {
    expect(dailyLimitUsage({ ...limit, type: 'streak' }, [], now)).toBeNull()
    expect(dailyLimitUsage({ ...limit, target: 50 }, [], now)).toBeNull()
  })
  it('counts cigarettes, not percent, for a picked limit above 10', () => {
    const picked = { ...limit, target: 15, redMeanTitle: 'DAILY LIMIT' }
    expect(dailyLimitUsage(picked, smoked(16), now)).toEqual({ used: 16, limit: 15, over: 1, percent: 100 })
    expect(goalCurrent(picked, smoked(4), now)).toBe(11)
  })
})

describe('weekToDateChange', () => {
  const at = (month: number, day: number, hour: number, count = 1) => ({ date: new Date(2026, month, day, hour).toISOString(), count })
  const tuesday = new Date(2026, 11, 22, 11) // the week starts on Sunday the 20th
  it('compares up to the same moment last week, not the whole day', () => {
    const entries = [at(11, 13, 9, 2), at(11, 15, 11, 1), at(11, 15, 12, 5), at(11, 18, 9, 5), at(11, 20, 0, 1), at(11, 22, 10, 1)]
    expect(weekToDateChange(entries, tuesday)).toBe(-1)
    expect(weekToDateChange([...entries, at(11, 22, 11, 3)], tuesday)).toBe(2)
  })
  it('crosses a new year and starts over on Sunday', () => {
    expect(weekToDateChange([at(11, 27, 8, 4), { date: new Date(2027, 0, 3, 8).toISOString(), count: 1 }], new Date(2027, 0, 3, 9))).toBe(-3)
  })
  it('is null without logs last week and counts day-only records', () => {
    expect(weekToDateChange([at(11, 21, 9)], tuesday)).toBeNull()
    expect(weekToDateChange([{ date: '2026-12-01', count: 1 }, { date: '2026-12-15', count: 2 }, { date: '2026-12-22', count: 2 }], tuesday)).toBe(0)
  })
  it('is null when the first log came after last week had begun', () => {
    const sinceMonday = [14, 15, 16, 17, 18, 19, 20, 21, 22].map(day => at(11, day, 9, 10))
    expect(weekToDateChange(sinceMonday, tuesday)).toBeNull()
    expect(weekToDateChange([at(11, 13, 9, 10), ...sinceMonday], tuesday)).toBe(0)
  })
})
