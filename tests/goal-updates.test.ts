import { describe, expect, it } from 'vitest'
import { applyGoalUpdate, defaultReductionTarget, progressGoals } from '../lib/goalUpdates'
import type { Goal } from '../lib/dataTypes'

process.env.TZ = 'Asia/Seoul'
const NOW = new Date('2026-10-14T03:00:00.000Z')
const ago = (d: number) => new Date(NOW.getTime() - d * 86400000).toISOString()
const goal = (over: Partial<Goal>): Goal => ({ id: 'g', type: 'streak', target: 2, startDate: ago(3), status: 'active', currentValue: 0, title: 'T', description: '', difficulty: 'easy', icon: 'i', ...over })

describe('goal updates', () => {
  it('returns the same array and no changes when nothing moves', () => {
    const goals = [goal({ id: 'done', status: 'completed' }), goal({ id: 'manual', title: 'Cut in half' })]
    const result = progressGoals(goals, [], NOW)
    expect(result.next).toBe(goals)
    expect(result.changed).toEqual([])
    expect(result.completed).toEqual([])
  })

  it('reports only the goals that changed, completing non-reduction goals at the target', () => {
    const goals = [goal({ id: 'streak' }), goal({ id: 'reduce', type: 'reduction', target: 5 }), goal({ id: 'fresh', type: 'smoke_free_days', target: 7, startDate: NOW.toISOString() })]
    const { next, changed, completed } = progressGoals(goals, [], NOW)
    expect(next[2]).toBe(goals[2])
    expect(changed.map(g => g.id)).toEqual(['streak', 'reduce'])
    expect(completed.map(g => [g.id, g.completedAt])).toEqual([['streak', NOW.toISOString()]])
    expect(next[1]).toMatchObject({ currentValue: 5, status: 'active' })
  })

  it('completes an edited goal once it reaches the target, and only once', () => {
    const done = applyGoalUpdate(goal({ target: 3 }), { currentValue: 3 }, NOW)
    expect(done).toMatchObject({ status: 'completed', completedAt: NOW.toISOString() })
    const later = new Date(NOW.getTime() + 1000)
    expect(applyGoalUpdate(done, { currentValue: 4 }, later).completedAt).toBe(NOW.toISOString())
    expect(applyGoalUpdate(goal({ target: 3 }), { currentValue: 2 }, NOW).status).toBe('active')
  })

  it('defaults a reduction target to half the daily average, at least 1', () => {
    expect(defaultReductionTarget([{ cigarettes: 70 }])).toBe(5)
    expect(defaultReductionTarget([])).toBe(1)
  })
})
