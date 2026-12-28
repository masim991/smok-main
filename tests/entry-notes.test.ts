import { describe, expect, it } from 'vitest'
import { describeNote, formatTags, parseTags, withTags } from '../lib/entryNotes'
import { historyReports } from '../lib/historyMetrics'

const tags = (emotion = '', context = '', place = '') => ({ emotion, context, place })

describe('entry notes', () => {
  it('changes tags without losing how the log was made or an older text', () => {
    expect(withTags('[#geo] zone=Park; dwell>=3m [trg] e=stress', tags('', 'lunch'))).toBe('[#geo] zone=Park; dwell>=3m [trg] c=lunch')
    expect(withTags('old text', tags())).toBe('old text')
    expect(withTags('[trg] e=stress', tags())).toBeUndefined()
    expect(withTags(undefined, tags('calm'))).toBe('[trg] e=calm')
  })

  it('keeps the stored format', () => {
    expect(formatTags(tags(' stress ', 'lunch', 'office'))).toBe('[trg] e=stress;c=lunch;p=office')
    expect(formatTags(tags('', 'lunch'))).toBe('[trg] c=lunch')
    expect(formatTags(tags(' ', ''))).toBeUndefined()
  })
  it.each([
    ['all', tags('stress', 'lunch', 'office')],
    ['one', tags('', '', 'office')],
    ['separators in values', tags('a;b', 'x=y', 'p;q=r')],
  ])('reads back what it wrote: %s', (_name, input) => {
    expect(parseTags(formatTags(input))).toEqual(Object.entries(input).filter(([, v]) => v).map(([kind, value]) => ({ kind, value })))
  })
  it('reads older spacing and ignores empty or unknown parts', () => {
    expect(parseTags('[trg] e=stress; c=; p=office')).toEqual([{ kind: 'emotion', value: 'stress' }, { kind: 'place', value: 'office' }])
    expect(parseTags('[trg] x=1')).toEqual([])
    expect(parseTags('[trg] ')).toEqual([])
    expect(parseTags(null)).toEqual([])
  })
  it('names detected entries and leaves free text alone', () => {
    expect(describeNote('[#geo] zone=Park; dwell>=3m')).toEqual({ tags: [], source: 'location', text: '' })
    expect(describeNote('[#geofence] dwell').source).toBe('location')
    expect(describeNote('[#audio] lighter/smoke sound').source).toBe('audio')
    expect(describeNote('[#wearable] motion+SpO2')).toEqual({ tags: [], source: 'wearable', text: '' })
    expect(describeNote('after dinner')).toEqual({ tags: [], source: null, text: 'after dinner' })
    expect(describeNote('memo [trg] e=stress')).toEqual({ tags: [{ kind: 'emotion', value: 'stress' }], source: null, text: 'memo' })
  })
  it('counts the same values the list shows', () => {
    const notes = formatTags(tags('a;b', 'x=y', 'office'))
    const report = historyReports([{ date: '2026-12-22T03:00:00Z', count: 2, notes }])
    expect([report.emotion, report.context, report.place]).toEqual([[['a;b', 2]], [['x=y', 2]], [['office', 2]]])
  })
})
