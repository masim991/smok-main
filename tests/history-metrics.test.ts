import { describe, expect, it } from 'vitest'
import { lastEntry } from '../lib/lastEntry'
import { chartLabel, chartPeak } from '../lib/chartSummary'
import { historyReports, historyStats, monthBuckets, recentMonths, threeHourBlocks } from '../lib/historyMetrics'

process.env.TZ = 'Asia/Seoul'

describe('history metrics', () => {
  it('returns zeros after all entries are removed', () => {
    expect(historyStats([], new Date(2026, 9, 14))).toEqual({ total: 0, average: null, trend: null, streak: 0, smokeFreeDays: 0, trackedDays: 0, smokingDays: 0 })
  })
  it('counts calendar days and completed smoke-free days, not only logged days', () => {
    const entries = [{ date: '2026-10-11T03:00:00Z', count: 2 }, { date: '2026-10-13T15:30:00Z', count: 1 }]
    const stats = historyStats(entries, new Date(2026, 9, 14))
    expect(stats).toMatchObject({ total: 3, average: 0.7, streak: 2, smokeFreeDays: 2, trackedDays: 3, smokingDays: 2 })
  })
  it('leaves today out of the average, and has none on the first day', () => {
    const today = { date: '2026-10-14T03:00:00Z', count: 20 }
    expect(historyStats([today], new Date(2026, 9, 14))).toMatchObject({ total: 20, average: null })
    expect(historyStats([today, { date: '2026-10-13T03:00:00Z', count: 4 }], new Date(2026, 9, 14)).average).toBe(4)
  })
  it('keeps old logs without a time out of the hours, on their own weekday', () => {
    const report = historyReports([{ date: '2026-10-14', count: 3 }])
    expect(report.hours.every(count => count === 0)).toBe(true)
    expect(report).toMatchObject({ untimed: 3, weekdays: [0, 0, 0, 3, 0, 0, 0] })
  })
  it('finds the newest log, without making up a time', () => {
    expect(lastEntry([])).toBeNull()
    expect(lastEntry([{ date: '2026-10-14T03:00:00Z', count: 1 }, { date: '2026-10-13', count: 1 }, { date: 'bad', count: 1 }])).toEqual({ at: new Date('2026-10-14T03:00:00Z'), timed: true })
    expect(lastEntry([{ date: '2026-10-15', count: 1 }, { date: '2026-10-14T03:00:00Z', count: 1 }])).toEqual({ at: new Date(2026, 9, 15), timed: false })
  })
  it('groups UTC instants by local month regardless of insertion order', () => {
    const entries = [{ date: '2026-10-31T15:30:00Z', count: 2 }, { date: '2026-10-31T10:00:00Z', count: 1 }]
    expect(monthBuckets(entries)).toEqual([{ date: '2026-10', cigarettes: 1 }, { date: '2026-11', cigarettes: 2 }])
  })
  it('aggregates local weekday, hour and trigger counts in one report', () => {
    const report = historyReports([
      { date: '2026-10-14T12:00:00Z', count: 2, notes: '[trg] e=stress; c=break; p=office' },
      { date: '2026-10-14T13:00:00Z', count: 1, notes: '[trg] e=stress' },
      { date: 'bad date', count: 5 },
    ])
    expect(report.weekdays[3]).toBe(3)
    expect(report.hours[21]).toBe(2)
    expect(report.hours[22]).toBe(1)
    expect(report.emotion).toEqual([['stress', 3]])
    expect(report.context).toEqual([['break', 2]])
    expect(report.place).toEqual([['office', 2]])
  })
  it('has no trend without a previous period, and tells it from no change', () => {
    const at = (day: number, count = 2) => ({ date: new Date(2026, 11, day, 12).toISOString(), count })
    const now = new Date(2026, 11, 29)
    expect(historyStats([at(20)], now).trend).toBeNull()
    const before = at(0) // Nov 30, before both periods
    expect(historyStats([before, at(20), at(5)], now).trend).toBe(0)
    expect(historyStats([before, at(20, 3), at(5)], now).trend).toBe(50)
  })
  it('has no trend until logs cover both periods', () => {
    const now = new Date(2026, 11, 29)
    const daily = (days: number) => Array.from({ length: days }, (_, i) => ({ date: new Date(2026, 11, 28 - i, 12).toISOString(), count: 10 }))
    expect(historyStats(daily(27), now).trend).toBeNull() // the same 10 a day used to read as an increase
    expect(historyStats(daily(28), now).trend).toBe(0)
  })
  it('fills months without a log, across a year, and never starts before the first log', () => {
    const at = (year: number, month: number) => ({ date: new Date(year, month, 10).toISOString(), count: 1 })
    expect(recentMonths([at(2026, 10), at(2027, 0)], new Date(2027, 1, 28)).map(m => [m.date, m.cigarettes]))
      .toEqual([['2026-11', 1], ['2026-12', 0], ['2027-01', 1], ['2027-02', 0]])
    expect(recentMonths([at(2020, 0)], new Date(2027, 1, 28))).toHaveLength(6)
    expect(recentMonths([], new Date(2027, 1, 28))).toEqual([])
  })
  it('keeps the total in three-hour blocks and splits at their boundaries', () => {
    const hours = Array<number>(24).fill(0)
    hours[2] = 1; hours[3] = 2; hours[23] = 4
    expect(threeHourBlocks(hours)).toEqual([1, 2, 0, 0, 0, 0, 0, 4])
  })
  it('summarises a chart in words', () => {
    const items = [3, 4, 0].map((value, i) => ({ label: 'x', name: ['Mon', 'Tue', 'Wed'][i], value }))
    expect(chartPeak(items)).toEqual({ total: 7, max: 4, names: ['Tue'] })
    expect(chartPeak(items.map(i => ({ ...i, value: 1 }))).names).toEqual([])
    expect(chartPeak([])).toEqual({ total: 0, max: 0, names: [] })
    expect(chartLabel('Week', items)).toBe('Week. Mon 3, Tue 4, Wed 0')
  })
})
