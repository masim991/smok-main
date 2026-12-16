import { describe, expect, it } from 'vitest'
import { resolveTheme } from '../lib/themePrefs'

describe('resolveTheme', () => {
  it('keeps the supported themes', () => {
    expect(resolveTheme('light')).toBe('light')
    expect(resolveTheme('dark')).toBe('dark')
  })

  it('maps the removed redMean theme to dark', () => {
    expect(resolveTheme('redMean')).toBe('dark')
  })

  it('falls back to light for missing or unknown values', () => {
    expect(resolveTheme(null)).toBe('light')
    expect(resolveTheme(undefined)).toBe('light')
    expect(resolveTheme('purple')).toBe('light')
    expect(resolveTheme(42)).toBe('light')
  })
})
