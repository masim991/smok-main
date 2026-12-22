"use client"

import type * as React from "react"
import { createContext, useContext, useEffect, type ReactNode, useCallback } from "react"
import i18n from "i18next"
import { type IStorage } from "@/components/services/storage/Storage"
import { notificationService } from "@/components/services/notifications/LocalNotifications"
import { entriesOnDay, weekSummary, monthTrend, goalProgress } from "@/lib/recordMetrics"
import { applyGoalUpdate, defaultReductionTarget, progressGoals } from "@/lib/goalUpdates"
import { useAccountStore, type SyncConflict } from "@/components/contexts/useAccountStore"
import type { Goal, SmokeEntry } from "@/lib/dataTypes"
export type { Goal, GoalType, SmokeEntry } from "@/lib/dataTypes"

// 추천 목표 템플릿(초기 선택용)
export const PRESET_GOALS = [
  {
    type: "reduction" as const,
    title: "Reduce Daily Cigarettes",
    description: "Gradually reduce your daily cigarette intake",
    target: 5,
  },
  {
    type: "smoke_free_days" as const,
    title: "Smoke-Free Days",
    description: "Have more days without smoking",
    target: 3,
  },
  {
    type: "milestone" as const,
    title: "7-Day Milestone",
    description: "Go 7 days without smoking",
    target: 7,
  },
  {
    type: "reduction" as const,
    title: "Half Your Intake",
    description: "Cut your daily cigarettes in half",
    target: 10, // This should be calculated based on user's average
  },
  {
    type: "smoke_free_days" as const,
    title: "Weekend Warrior",
    description: "Keep your weekends smoke-free",
    target: 2,
  },
]

// 전역 데이터 컨텍스트에서 제공하는 기능 정의
interface DataContextType {
  entries: SmokeEntry[]
  goals: Goal[]
  // opts.id makes the write idempotent (a repeat with the same id is a no-op); opts.date backdates it.
  addEntry: (count: number, notes?: string, opts?: { id?: string; date?: string }) => Promise<void>
  removeEntry: (id: string) => Promise<void>
  addGoal: (goal: Omit<Goal, "id" | "status" | "startDate" | "completedAt">) => Promise<Goal>
  updateGoal: (id: string, updates: Partial<Goal>) => Promise<Goal | undefined>
  removeGoal: (id: string) => Promise<void>
  getEntriesByDate: (date: Date) => SmokeEntry[]
  getWeeklySummary: () => { day: string; date: string; cigarettes: number }[]
  getMonthlyTrend: () => { week: number; average: number; startDate: string; endDate: string }[]
  getGoalProgress: (goal: Goal) => { current: number; target: number; progress: number }
  getActiveGoals: () => Goal[]
  getCompletedGoals: () => Goal[]
  updateGoalProgress: (id: string, progress: number) => Promise<void>
  completeGoal: (id: string) => Promise<void>
  // True once the signed-in (or guest) scope has finished loading.
  ready: boolean
  syncError: string | null
  retrySync: () => Promise<void>
  // Records that differ from the account copy or are missing there. The user picks which side to keep.
  conflicts: SyncConflict[]
  resolveConflicts: (chosen: readonly SyncConflict[], keep: 'device' | 'account') => Promise<void>
  legacyDataAvailable: boolean
  importLegacyData: () => Promise<void>
}

const DataContext = createContext<DataContextType | undefined>(undefined)

interface DataProviderProps {
  children: ReactNode
  storage?: IStorage // Optional dependency injection for future DB swap
}

export const DataProvider: React.FC<DataProviderProps> = ({ children, storage }) => {
  const { visibleEntries, visibleGoals, rawEntries, rawGoals, ready, isLoading, syncError, conflicts, resolveConflicts, legacyDataAvailable, saveLocal, retrySync, importLegacyData } = useAccountStore(storage)
  // Helper functions for goals
  // 활성 목표 목록 반환
  const getActiveGoals = useCallback(() => {
    return visibleGoals.filter(goal => goal.status === 'active')
  }, [visibleGoals])

  // 완료된 목표 목록 반환
  const getCompletedGoals = useCallback(() => {
    return visibleGoals.filter(goal => goal.status === 'completed')
  }, [visibleGoals])

  const updateGoalProgress = useCallback(async (id: string, progress: number) => {
    try {
      await saveLocal(current => current, current => current.map(goal =>
        goal.id === id ? { ...goal, currentValue: progress } : goal
      ), (_entries, updatedGoals) => {
        const changed = updatedGoals.find(goal => goal.id === id)
        return changed ? [{ table: 'goals', kind: 'upsert', id, value: changed }] : []
      })
    } catch (error) {
      console.error('Error updating goal progress:', error)
      throw error
    }
  }, [saveLocal])

  const completeGoal = useCallback(async (id: string) => {
    try {
      await saveLocal(current => current, current => current.map(item =>
        item.id === id ? {
          ...item,
          status: 'completed' as const,
          completedAt: new Date().toISOString()
        } : item
      ), (_entries, updatedGoals) => {
        const changed = updatedGoals.find(item => item.id === id)
        return changed ? [{ table: 'goals', kind: 'upsert', id, value: changed }] : []
      })
    } catch (error) {
      console.error('Error completing goal:', error)
      throw error
    }
  }, [saveLocal])

  // 기록 추가: 로컬 상태/저장소 갱신 후 로그인 시 Supabase upsert
  const addEntry = async (count: number, notes?: string, opts?: { id?: string; date?: string }): Promise<void> => {
    try {
      const newEntry: SmokeEntry = {
        id: opts?.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        date: opts?.date ?? new Date().toISOString(),
        count,
        notes,
      }
      // Checked against the queued snapshot, so two rapid calls with one id still write once.
      let exists = false
      await saveLocal(
        current => (exists = current.some(entry => entry.id === newEntry.id)) ? current : [...current, newEntry],
        current => current,
        () => exists ? [] : [{ table: 'entries', kind: 'upsert', id: newEntry.id, value: newEntry }],
      )
    } catch (error) {
      console.error("Error adding entry:", error)
      throw error
    }
  }

  // 기록 삭제: 로컬/원격 삭제
  const removeEntry = async (id: string) => {
    try {
      await saveLocal(current => current.filter(entry => entry.id !== id), current => current, [{ table: 'entries', kind: 'delete', id }])
    } catch (error) {
      console.error("Error removing entry:", error)
      throw error
    }
  }

  // 목표 추가: 기본값/시작일 설정 후 로컬/원격 반영 + 알림 예약
  const addGoal = async (goal: Omit<Goal, "id" | "status" | "startDate" | "completedAt">) => {
    try {
      // If target is 0, calculate it based on user's average for reduction goals
      let target = goal.target
      if (goal.type === "reduction" && target === 0) {
        target = defaultReductionTarget(getWeeklySummary())
      }

      const newGoal: Goal = {
        ...goal,
        target,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        status: "active",
        startDate: new Date().toISOString(),
        currentValue: goal.currentValue || 0,
      }
      await saveLocal(current => current, current => [...current, newGoal], [{ table: 'goals', kind: 'upsert', id: newGoal.id, value: newGoal }])
      
      // Schedule notification for new goal
      try {
        await notificationService.scheduleGoalReminder(newGoal.title, newGoal.description)
      } catch (notifError) {
        console.log('Could not schedule notification:', notifError)
      }
      
      return newGoal
    } catch (error) {
      console.error("Error adding goal:", error)
      throw error
    }
  }

  // 목표 업데이트: 완료 조건 체크 포함, 로컬/원격 반영
  const updateGoal = async (id: string, updates: Partial<Goal>) => {
    try {
      let changed: Goal | undefined
      await saveLocal(current => current, current => current.map((goal) => {
        if (goal.id === id) {
          const updatedGoal = applyGoalUpdate(goal, updates, new Date())
          changed = updatedGoal
          return updatedGoal
        }
        return goal
      }), (_entries, updatedGoals) => {
        const updated = updatedGoals.find(goal => goal.id === id)
        return updated ? [{ table: 'goals', kind: 'upsert', id, value: updated }] : []
      })
      return changed
    } catch (error) {
      console.error("Error updating goal:", error)
      throw error
    }
  }

  // 목표 삭제: 로컬/원격 반영
  const removeGoal = async (id: string) => {
    try {
      await saveLocal(current => current, current => current.filter(goal => goal.id !== id), [{ table: 'goals', kind: 'delete', id }])
    } catch (error) {
      console.error("Error removing goal:", error)
      throw error
    }
  }

  // 특정 날짜의 기록 반환
  const getEntriesByDate = (date: Date): SmokeEntry[] => {
    return entriesOnDay(visibleEntries, date)
  }

  // 이번 주(일요일 시작) 요일별 총 개비
  const getWeeklySummary = (): { day: string; date: string; cigarettes: number }[] => {
    return weekSummary(visibleEntries, new Date())
  }

  // 이번 달 주차별 평균 추세
  const getMonthlyTrend = (): { week: number; average: number; startDate: string; endDate: string }[] => {
    return monthTrend(visibleEntries, new Date())
  }

  // entries 변화에 따라 활성 목표의 진행도 갱신 및 완료 처리
  const updateGoalsProgress = useCallback(async () => {
    try {
      if (rawGoals.length === 0) return
      const completed: Goal[] = []
      // One clock reading per pass (previously one per goal).
      const now = new Date()
      let changed: Goal[] = []
      await saveLocal(current => current, (currentGoals, currentEntries) => {
        const result = progressGoals(currentGoals, currentEntries, now)
        changed = result.changed
        completed.push(...result.completed)
        return result.next
      }, () => changed.map(goal => ({ table: 'goals', kind: 'upsert', id: goal.id, value: goal, derived: true })))
      for (const goal of completed) {
        notificationService.scheduleGoalReminder(
          goal.title || i18n.t('tabs.goals'),
          i18n.t('notifications.goalReached', { title: goal.title })
        ).catch(console.error)
      }
    } catch (error) {
      console.error("Error updating goals progress:", error)
    }
  }, [rawEntries, rawGoals, saveLocal])

  // entries 변경 시 진행도 자동 업데이트
  useEffect(() => {
    if (!isLoading) {
      updateGoalsProgress()
    }
  }, [rawEntries, updateGoalsProgress, isLoading])

  // 개별 목표 진행도 계산(퍼센트)
  const getGoalProgress = (goal: Goal) => {
    return goalProgress(goal, visibleEntries, new Date())
  }

  const contextValue: DataContextType = {
    entries: visibleEntries,
    goals: visibleGoals,
    addEntry,
    removeEntry,
    addGoal,
    updateGoal,
    removeGoal,
    getEntriesByDate,
    getWeeklySummary,
    getMonthlyTrend,
    getGoalProgress,
    getActiveGoals,
    getCompletedGoals,
    updateGoalProgress,
    completeGoal,
    ready,
    syncError,
    retrySync,
    conflicts,
    resolveConflicts,
    legacyDataAvailable,
    importLegacyData,
  }

  return (
    <DataContext.Provider value={contextValue}>
      {children}
    </DataContext.Provider>
  );
};
export const useData = () => {
  const context = useContext(DataContext)
  if (context === undefined) {
    throw new Error("useData must be used within a DataProvider")
  }
  return context
}
