import { expect, it } from 'vitest'
import { entriesCsv } from '../lib/exportCsv'
import { errorMessage } from '../lib/errorMessage'

process.env.TZ = 'Asia/Seoul'

it('writes logs in local time, oldest first, and keeps commas, quotes and formulas as text', () => {
  const csv = entriesCsv([
    { id: 'b', date: '2026-12-28T16:05:00.000Z', count: 2, notes: '[trg] e=화남, 피곤;c=="hi"' },
    { id: 'a', date: '2026-12-27', count: 1, notes: 'old text' },
  ] as any, ['날짜', '시각'])
  expect(csv).toBe('\uFEFF날짜,시각\r\n2026-12-27,,1,,,,old text\r\n2026-12-29,01:05,2,"화남, 피곤","\'=""hi""",,\r\n')
})

it('explains known sign-in errors and passes unknown ones on', () => {
  expect(errorMessage({ message: 'Invalid login credentials', code: 'invalid_credentials' })).not.toBe('Invalid login credentials')
  expect(errorMessage({ message: 'x', code: 'toString' })).toBe('x')
})
