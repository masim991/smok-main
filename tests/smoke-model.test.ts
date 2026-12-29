import { describe, expect, it } from 'vitest'
import { puffProbabilities, smokeEpisodes } from '@/lib/smokeModel'
import fixture from './fixtures/smoke-model.json'

const samples = fixture.samples.map(([t, x, y, z]) => ({ t, x, y, z }))
const rule = { threshold: 0.9, puffs: 3, withinMin: 4, puffGapSec: 6, mergeSec: 180, maxSec: 1800 }
const peaks = (...at: number[]) => at.flatMap(t => [{ t: t - 1, p: 0 }, { t, p: 1 }, { t: t + 1, p: 0 }])

describe('smoke model', () => {
  it('gives the same answer as the training script', () => {
    const got = puffProbabilities(samples)
    expect(got.map(w => w.t)).toHaveLength(fixture.t.length)
    got.forEach((w, i) => {
      expect(w.t).toBeCloseTo(fixture.t[i], 3)
      expect(Math.abs(w.p - fixture.p[i])).toBeLessThan(0.002)
    })
  })
  it('groups puffs into the same cigarettes as the training script', () => {
    const puffs = new Set(fixture.puffs)
    const windows = Array.from({ length: fixture.windows }, (_, t) => ({ t, p: puffs.has(t) ? 0.97 : 0.1 }))
    expect(fixture.dropped).toBeGreaterThan(0)
    expect(fixture.episodes.length).toBeGreaterThan(1)
    expect(smokeEpisodes(windows).map(e => [e.start, e.end])).toEqual(fixture.episodes)
  })
  it('leaves out windows with a recording gap and accepts no data', () => {
    expect(puffProbabilities([])).toEqual([])
    const t = samples[300].t
    const gap = puffProbabilities(samples.filter(s => s.t < t || s.t > t + 3))
    expect(gap.some(w => w.t > t && w.t < t + 3)).toBe(false)
    expect(gap.length).toBeGreaterThan(0)
  })
  it('needs several puffs close together and joins them into one cigarette', () => {
    expect(smokeEpisodes(peaks(0, 60), { rule })).toEqual([])
    expect(smokeEpisodes(peaks(0, 200, 400), { rule })).toEqual([])
    expect(smokeEpisodes(peaks(0, 60, 120, 180), { rule })).toEqual([{ start: 0, end: 180 }])
    expect(smokeEpisodes(peaks(0, 60, 120, 2000, 2060, 2120), { rule })).toHaveLength(2)
  })
  it('drops an alarm that runs too long to be one cigarette', () => {
    expect(smokeEpisodes(peaks(...Array.from({ length: 40 }, (_, i) => i * 60)), { rule })).toEqual([])
  })
})
