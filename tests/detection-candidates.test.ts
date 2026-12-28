import { describe, expect, it } from 'vitest'
import {
  addCandidate, appendStayEvent, autoAccepts, CANDIDATE_TTL_MS, candidatesKey, eventCandidate, expireCandidates,
  legacyCandidate, parseCandidates, parseEvents, removeEvents, resolveDetectionMode, splitEvents, takeCandidate,
  type DetectionCandidate, type DetectionEvent,
} from '../lib/detectionCandidates'

const NOW = Date.parse('2026-12-21T12:00:00.000Z')
const iso = (ms: number) => new Date(ms).toISOString()
const cand = (stayKey: string, at = NOW, source: DetectionCandidate['source'] = 'stay'): DetectionCandidate =>
  ({ id: `id-${stayKey}`, detectedAt: iso(at), source, note: '[#geofence] dwell', count: 1, stayKey })
const ev = (key: string, owner: string | null, at = NOW): DetectionEvent => ({ key, owner, at: iso(at), stayKey: key })

describe('detection candidates', () => {
  it('encodes the account id in the storage key', () => {
    expect(candidatesKey('a/b c')).toBe('@SmokeTracker:detectionCandidates:a%2Fb%20c')
  })

  it('resolves the mode: saved value, then the old boolean, then confirm', () => {
    expect(resolveDetectionMode('off', 'true')).toBe('off')
    expect(resolveDetectionMode(null, 'true')).toBe('auto')
    expect(resolveDetectionMode(null, 'false')).toBe('off')
    expect(resolveDetectionMode(null, null)).toBe('confirm')
    expect(resolveDetectionMode('weird', 'junk')).toBe('confirm')
  })

  it('keeps one candidate per stay', () => {
    const list = addCandidate(addCandidate([], cand('s1')), { ...cand('s1'), id: 'other' })
    expect(list.map(c => c.id)).toEqual(['id-s1'])
  })

  it('expires candidates at exactly 24 hours', () => {
    const list = [cand('fresh', NOW - CANDIDATE_TTL_MS + 1), cand('old', NOW - CANDIDATE_TTL_MS), { ...cand('bad'), detectedAt: 'nope' }]
    expect(expireCandidates(list, NOW).map(c => c.stayKey)).toEqual(['fresh'])
  })

  it('takes a candidate once', () => {
    const first = takeCandidate([cand('s1')], 'id-s1')
    expect(first.taken?.stayKey).toBe('s1')
    expect(takeCandidate(first.list, 'id-s1').taken).toBeUndefined()
  })

  it('hands over only the owner’s events, drops ownerless and expired ones, keeps other owners’', () => {
    const events = [ev('a1', 'A'), ev('b1', 'B'), ev('n1', null), ev('a-old', 'A', NOW - CANDIDATE_TTL_MS)]
    const { mine, done } = splitEvents(events, 'A', NOW)
    expect(mine.map(e => e.key)).toEqual(['a1'])
    expect(removeEvents(events, done).map(e => e.key)).toEqual(['b1'])
  })

  it('keeps events the background added while the list was being processed', () => {
    const before = [ev('a1', 'A')]
    const { done } = splitEvents(before, 'A', NOW)
    const latest = [...before, ev('a2', 'A')]
    expect(removeEvents(latest, done).map(e => e.key)).toEqual(['a2'])
  })

  it('turns an event into a one-cigarette stay candidate', () => {
    expect(eventCandidate(ev('a1', 'A'))).toMatchObject({ source: 'stay', count: 1, stayKey: 'a1', detectedAt: iso(NOW) })
    expect(eventCandidate(ev('a1', 'A')).id).toBe(eventCandidate(ev('a1', 'A')).id)
    expect(eventCandidate(ev('a1', 'A')).id).not.toBe(eventCandidate(ev('a2', 'A')).id)
    const stay = appendStayEvent([], 'A', 1000, NOW)[0]
    expect(eventCandidate({ ...stay, at: iso(NOW + 60_000) }).id).toBe(eventCandidate(stay).id)
    expect(eventCandidate(stay).id.startsWith('1000-')).toBe(true)
  })

  it('makes legacy candidates unique per migration and never auto-records them', () => {
    const one = legacyCandidate(3, NOW)
    const two = legacyCandidate(2, NOW + 1)
    expect(one).toMatchObject({ source: 'legacy', count: 3 })
    expect(addCandidate([one], two)).toHaveLength(2)
    expect(autoAccepts('auto', one)).toBe(false)
    expect(autoAccepts('auto', cand('s1'))).toBe(true)
    expect(autoAccepts('confirm', cand('s1'))).toBe(false)
  })

  it('ignores damaged stored data', () => {
    expect(parseEvents('not json')).toEqual([])
    expect(parseEvents(JSON.stringify([{ key: 1 }, ev('a1', 'A')]))).toHaveLength(1)
    expect(parseCandidates(JSON.stringify([{ id: 'x' }, cand('s1')]))).toHaveLength(1)
  })

  it('appends one background event per stay and owner', () => {
    const once = appendStayEvent([], 'A', 1000, NOW)
    expect(appendStayEvent(once, 'A', 1000, NOW + 5000)).toBe(once)
    expect(once[0]).toMatchObject({ owner: 'A', stayKey: 'stay:1000', at: iso(NOW) })
    expect(appendStayEvent(once, 'B', 1000, NOW)).toHaveLength(2)
  })
})
