import { describe, expect, it } from 'vitest'
import { bannerAccent, buttonColors } from '../components/ui/tokens'

const c = {
  primary: 'P', error: 'E', warning: 'W', surface: 'S', border: 'B', text: 'T',
  onPrimary: 'oP', onStatus: 'oS',
}

describe('buttonColors', () => {
  it('puts onPrimary text on the primary fill', () => {
    expect(buttonColors('primary', c)).toEqual({ background: 'P', text: 'oP', border: 'P' })
  })
  it('puts onStatus text on the error fill for danger', () => {
    expect(buttonColors('danger', c)).toEqual({ background: 'E', text: 'oS', border: 'E' })
  })
  it('keeps secondary transparent with body text', () => {
    expect(buttonColors('secondary', c)).toEqual({ background: 'transparent', text: 'T', border: 'B' })
  })
})

describe('bannerAccent', () => {
  it('maps each tone to its status color', () => {
    expect([bannerAccent('info', c), bannerAccent('warning', c), bannerAccent('error', c)]).toEqual(['P', 'W', 'E'])
  })
})
