import type { Goal } from '@/lib/dataTypes'
import { goalCurrent, isDerivedProgress, isManualOnlyGoal, type DatedEntry } from '@/lib/recordMetrics'
import { sameRecord } from '@/lib/syncPolicy'

// Recomputes automatic goals. `next` is `goals` itself when nothing changed, so callers can skip the save.
// `changed` holds the goals that differ from `goals` at the same index.
export function progressGoals(goals: Goal[], entries: readonly DatedEntry[], now: Date, mayComplete = true): { next: Goal[]; changed: Goal[]; completed: Goal[] } {
  const completed: Goal[] = []
  const mapped = goals.map(goal => {
    if (goal.status !== 'active' || isManualOnlyGoal(goal)) return goal
    const currentValue = goalCurrent(goal, entries, now)
    const shouldComplete = mayComplete && goal.type !== 'reduction' && goal.target > 0 && currentValue >= goal.target
    if (goal.currentValue === currentValue && !shouldComplete) return goal
    const updated: Goal = {
      ...goal,
      currentValue,
      ...(shouldComplete ? { status: 'completed' as const, completedAt: now.toISOString() } : {}),
    }
    if (shouldComplete) completed.push(updated)
    return updated
  })
  const changed = mapped.filter((goal, index) => goal !== goals[index])
  return { next: changed.length ? mapped : goals, changed, completed }
}

// Progress of an active goal is recomputed from entries, so a different stored value is not a conflicting edit.
// `derived`: the app's own recompute is waiting to be sent, so completing the goal automatically is not an edit either.
export function onlyProgressDiffers(local: Goal, server: Goal, derived = false): boolean {
  const plain = (goal: Goal) => ({ ...goal, currentValue: 0, status: 'active', completedAt: undefined })
  if (derived && server.status === 'active' && sameRecord(plain(local), plain(server))) return true
  // Two devices complete a computed goal on their own, each with its own day and count. There is nothing to choose.
  if (local.status === 'completed' && server.status === 'completed') return isDerivedProgress(local) && sameRecord(plain(local), plain(server))
  return local.status === 'active' && server.status === 'active' && isDerivedProgress(local)
    && sameRecord({ ...local, currentValue: 0 }, { ...server, currentValue: 0 })
}

// Merges an edit and completes the goal once its value reaches the target.
export function applyGoalUpdate(goal: Goal, updates: Partial<Goal>, now: Date): Goal {
  const updated = { ...goal, ...updates }
  if (updated.currentValue !== undefined && updated.currentValue >= updated.target && updated.status !== 'completed') {
    updated.status = 'completed'
    updated.completedAt = now.toISOString()
  }
  return updated
}

// A reduction goal created with target 0 aims for half the weekly daily average, from 1 to 10 (a target above 10 means a percentage).
export function defaultReductionTarget(week: readonly { cigarettes: number }[]): number {
  const weeklyAvg = week.reduce((sum, day) => sum + day.cigarettes, 0) / 7
  return Math.min(10, Math.max(1, Math.floor(weeklyAvg * 0.5)))
}
