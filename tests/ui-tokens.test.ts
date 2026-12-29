import { describe, expect, it } from 'vitest'
import { bannerAccent, buttonColors } from '../components/ui/tokens'

const c = {
  primary: 'P', error: 'E', warning: 'W', surface: 'S', control: 'C', text: 'T',
  onPrimary: 'oP', onStatus: 'oS',
}

describe('buttonColors', () => {
  it('puts onPrimary text on the primary fill', () => {
    expect(buttonColors('primary', c)).toEqual({ background: 'P', text: 'oP', border: 'P' })
  })
  it('shows danger by its text, without a fill', () => {
    expect(buttonColors('danger', c)).toEqual({ background: 'transparent', text: 'E', border: 'C' })
  })
  it('keeps secondary transparent with body text', () => {
    expect(buttonColors('secondary', c)).toEqual({ background: 'transparent', text: 'T', border: 'C' })
  })
  it('gives a text button no edge', () => {
    expect(buttonColors('text', c)).toEqual({ background: 'transparent', text: 'P', border: 'transparent' })
  })
})

describe('bannerAccent', () => {
  it('maps each tone to its status color', () => {
    expect([bannerAccent('info', c), bannerAccent('warning', c), bannerAccent('error', c)]).toEqual(['P', 'W', 'E'])
  })
})
