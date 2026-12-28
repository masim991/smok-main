import { describe, expect, it } from 'vitest'
import { stepValue } from '@/lib/stepper'

describe('stepValue', () => {
  it('moves by one inside the range', () => {
    expect(stepValue(5, 1, 1, 60)).toBe(6)
    expect(stepValue(5, -1, 1, 60)).toBe(4)
  })
  it('never leaves the range', () => {
    expect(stepValue(60, 1, 1, 60)).toBe(60)
    expect(stepValue(1, -1, 1, 60)).toBe(1)
    expect(stepValue(0, -1, 0, 20)).toBe(0)
    expect(stepValue(99, 0, 0, 10)).toBe(10)
  })
  it('keeps whole numbers', () => {
    expect(stepValue(2.6, 1, 1, 60)).toBe(4)
    expect(stepValue(Number.NaN, 1, 1, 60)).toBe(2)
  })
})
