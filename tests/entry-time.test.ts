import { describe, expect, it } from 'vitest'
import { entryInstant } from '../lib/entryTime'
import { entriesOnDay, localDayKey } from '../lib/recordMetrics'

process.env.TZ = 'Asia/Seoul'

describe('entryInstant', () => {
  const now = new Date(2026, 11, 22, 11, 6, 30)
  it('keeps a past day on that local day, also just after midnight', () => {
    expect(entryInstant('2026-12-21', now, null)).toEqual(new Date(2026, 11, 21, 11, 0))
    const late = entryInstant('2026-12-21', now, { hour: 0, minute: 30 })
    expect(late.toISOString()).toBe('2026-12-20T15:30:00.000Z')
    expect(localDayKey(late)).toBe('2026-12-21')
    expect(entriesOnDay([{ date: late.toISOString(), count: 2 }], new Date(2026, 11, 21, 12))).toHaveLength(1)
  })
  it('uses the exact time for today and never the future', () => {
    expect(entryInstant('2026-12-22', now, null)).toEqual(now)
    expect(entryInstant('2026-12-22', now, { hour: 9, minute: 20 })).toEqual(new Date(2026, 11, 22, 9, 20))
    expect(entryInstant('2026-12-22', now, { hour: 23, minute: 0 })).toEqual(now)
    expect(entryInstant('2026-12-25', now, null)).toEqual(now)
  })
})
