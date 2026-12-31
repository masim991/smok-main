import { describe, expect, it } from 'vitest'
import { peakHours } from '@/lib/peakHours'

const now = new Date(2026, 11, 21, 12, 0)
const at = (day: number, hour: number, count = 1) => ({ id: `${day}-${hour}`, date: new Date(2026, 11, day, hour, 5).toISOString(), count, notes: '' })

describe('peakHours', () => {
  it('ranks the busiest hours of the last 30 days, at most three', () => {
    const entries = [at(20, 8, 3), at(19, 8, 1), at(20, 13, 2), at(18, 22, 1), at(17, 6, 1)]
    expect(peakHours(entries as never, now)).toEqual(['08:00', '13:00', '06:00'])
  })
  it('leaves out logs without a time', () => {
    expect(peakHours([{ ...at(20, 8), date: '2026-12-20', count: 9 }, at(20, 13)] as never, now)).toEqual(['13:00'])
  })
  it('ignores older records and falls back without data', () => {
    expect(peakHours([at(1, 8, 5)].map(e => ({ ...e, date: new Date(2026, 9, 1, 8).toISOString() })) as never, now)).toEqual(['09:00', '12:00', '18:00'])
    expect(peakHours([], now)).toEqual(['09:00', '12:00', '18:00'])
  })
})
