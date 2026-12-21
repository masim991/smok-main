// Record and goal shapes shared by storage, sync and screens. Stored as-is; do not rename fields.
// 흡연 기록 항목 모델
export interface SmokeEntry {
  id: string
  date: string
  count: number
  notes?: string
}

export type GoalType = "reduction" | "smoke_free_days" | "milestone" | "streak"

// 목표 모델
export interface Goal {
  id: string
  type: GoalType
  target: number // e.g., 5 cigarettes for reduction, 7 for smoke-free days
  startDate: string
  status: "active" | "completed" | "failed"
  currentValue: number
  title: string
  description: string
  completedAt?: string
  difficulty: 'easy' | 'medium' | 'hard' | 'extreme'
  icon: string
  redMeanTitle?: string
  redMeanDescription?: string
}
