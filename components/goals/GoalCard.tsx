import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useData } from '@/components/contexts/DataContext';
import type { Goal } from '@/components/contexts/DataContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { confirmAction, notify } from '@/components/ui/dialogs';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { bodyLine, fontSize, space } from '@/components/ui/tokens';
import { useGoalProgress } from '@/components/goals/useGoalProgress';
import { goalText } from '@/lib/goalTemplates';
import { dailyLimitUsage } from '@/lib/recordMetrics';

// Active goals can be ended, ended goals can be deleted, a daily limit can also be changed.
export function GoalCard({ goal, onChangeLimit }: { goal: Goal; onChangeLimit: () => void }) {
  const { colors } = useTheme();
  const { entries, completeGoal, removeGoal } = useData();
  const { t, i18n } = useTranslation();
  const progress = useGoalProgress()(goal);
  const { title, description } = goalText(goal, t);
  const ended = goal.status === 'completed';
  const action = ended ? 'delete' : 'end';

  const press = () => confirmAction({
    title: t(`goals.${action}.title`),
    message: t(`goals.${action}.body`),
    confirmLabel: t(`goals.${action}.confirm`),
    cancelLabel: t('common.cancel'),
    destructive: ended,
    onConfirm: async () => {
      try { await (ended ? removeGoal(goal.id) : completeGoal(goal.id)); }
      catch { notify(t('common.error'), t('goals.saveFailed')); }
    },
  });

  const body = { color: colors.textSecondary, fontSize: fontSize.body, lineHeight: bodyLine };
  return (
    <Card title={title}>
      {description ? <Text style={body}>{description}</Text> : null}
      {ended ? (
        goal.completedAt ? <Text style={body}>{t('goals.endedOn', { date: new Date(goal.completedAt).toLocaleDateString(i18n.language) })}</Text> : null
      ) : (
        <>
          {progress.percent === null ? null : <ProgressBar percent={progress.percent} over={!!progress.over} />}
          {progress.over ? <Text style={{ color: colors.text, fontSize: fontSize.bodyLarge, fontWeight: '700' }}>{progress.over}</Text> : null}
          <Text style={{ color: colors.text, fontSize: fontSize.bodyLarge }}>{progress.text}</Text>
        </>
      )}
      <View style={styles.action}>
        {!ended && dailyLimitUsage(goal, entries, new Date()) ? <Button label={t('goals.limit.change')} variant="text" onPress={onChangeLimit} /> : null}
        <Button label={t(`goals.${action}.button`)} variant={ended ? 'secondary' : 'text'} onPress={press} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ action: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.lg } });
