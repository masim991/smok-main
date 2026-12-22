import { describe, expect, it } from 'vitest'
import type { Goal } from '../lib/dataTypes'
import { applyGoalUpdate } from '../lib/goalUpdates'
import { AVAILABLE_GOAL_TEMPLATES, DAILY_LIMIT_KEY, goalText } from '../lib/goalTemplates'

const goal: Goal = { id: 'g', type: 'reduction', target: 5, currentValue: 5, title: 'saved title', description: 'saved', difficulty: 'medium', icon: '', status: 'active', startDate: '2026-01-01T00:00:00.000Z' }

describe('selectable goals', () => {
  it('does not offer goals whose baseline or schedule is missing from the stored model', () => {
    expect(AVAILABLE_GOAL_TEMPLATES.map(goal => goal.id)).toEqual(['week_streak', 'month_champion'])
  })
  it('shows known goals in the current language and leaves unknown ones as saved', () => {
    const t = (key: string, opts?: Record<string, unknown>) => [key, opts?.count].filter(Boolean).join(' ')
    expect(goalText({ ...goal, redMeanTitle: DAILY_LIMIT_KEY }, t).title).toBe('goals.limit.name 5')
    expect(goalText({ ...goal, redMeanTitle: 'STRICT DISCIPLINE' }, t).title).toBe('goals.templates.daily_limit_3.title')
    expect(goalText(goal, t).title).toBe('saved title')
  })
  it('does not end a limit when it is lowered', () => {
    expect(applyGoalUpdate(goal, { target: 2, currentValue: 0 }, new Date()).status).toBe('active')
  })
})
