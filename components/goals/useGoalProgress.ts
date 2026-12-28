import { useTranslation } from 'react-i18next';
import { useData } from '@/components/contexts/DataContext';
import type { Goal } from '@/lib/dataTypes';
import { dailyLimitUsage, isManualOnlyGoal } from '@/lib/recordMetrics';

// One wording and one bar for a goal on Home and Goals. A limit shows what was smoked, not what is left.
export function useGoalProgress() {
  const { t } = useTranslation();
  const { entries, getGoalProgress } = useData();
  return (goal: Goal): { percent: number | null; text: string; over?: boolean } => {
    if (isManualOnlyGoal(goal)) return { percent: null, text: t('goals.manualOnly') };
    const limit = dailyLimitUsage(goal, entries, new Date());
    if (limit) {
      const over = limit.over > 0 ? t('home.limitOver', { count: limit.over }) : '';
      return { percent: limit.percent, over: limit.over > 0, text: [t('home.limitUsed', { used: limit.used, limit: limit.limit }), over].filter(Boolean).join(' · ') };
    }
    const { current, target, progress } = getGoalProgress(goal);
    if (goal.type === 'streak' || goal.type === 'smoke_free_days') return { percent: progress, text: t('goals.days', { current, count: target }) };
    return { percent: progress, text: t('home.goalProgress', { current, target, percent: Math.round(progress) }) };
  };
}
