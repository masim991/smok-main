import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useData } from '@/components/contexts/DataContext';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { notify } from '@/components/ui/dialogs';
import { Stepper } from '@/components/ui/Stepper';
import { bodyLine, fontSize, space } from '@/components/ui/tokens';
import { AVAILABLE_GOAL_TEMPLATES, DAILY_LIMIT_KEY } from '@/lib/goalTemplates';
import { historyStats } from '@/lib/historyMetrics';
import { dailyLimitUsage } from '@/lib/recordMetrics';

const MAX_LIMIT = 40; // two packs

// Mounts only while open, so it always starts from the current goals.
export function GoalSelection({ onClose }: { onClose: () => void }) {
  const { colors } = useTheme();
  const { entries, addGoal, updateGoal, getActiveGoals } = useData();
  const { t } = useTranslation();
  const active = getActiveGoals();
  const current = active.find(goal => dailyLimitUsage(goal, [], new Date()));
  const [limit, setLimit] = useState(() => {
    const { average, total } = historyStats(entries, new Date());
    return current?.target ?? (Math.min(MAX_LIMIT, Math.round(average ?? total)) || 5);
  });
  const [saving, setSaving] = useState<string | null>(null);

  const save = async (id: string, task: () => Promise<unknown>) => {
    if (saving) return;
    setSaving(id);
    try {
      await task();
      onClose();
    } catch (error) {
      console.error(error);
      notify(t('common.error'), t('goals.saveFailed'));
      setSaving(null);
    }
  };

  const saveLimit = () => {
    // Progress is recomputed right after; 0 keeps a lowered limit from counting as reached.
    const values = { target: limit, currentValue: 0, title: t('goals.limit.name', { count: limit }), description: '', redMeanTitle: DAILY_LIMIT_KEY, redMeanDescription: undefined };
    return current ? updateGoal(current.id, values) : addGoal({ ...values, type: 'reduction', difficulty: 'medium', icon: '' });
  };

  const body = { color: colors.textSecondary, fontSize: fontSize.body, lineHeight: bodyLine };
  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Card title={t('goals.limit.title')}>
        <View style={styles.row}>
          <Text style={[styles.label, { color: colors.text }]}>{t('goals.limit.name', { count: limit })}</Text>
          <Stepper label={t('goals.limit.label')} value={limit} min={1} max={MAX_LIMIT} onChange={setLimit} />
        </View>
        <Button
          label={t(current ? 'goals.limit.change' : 'goals.limit.start')}
          disabled={current?.target === limit || (!!saving && saving !== 'limit')}
          loading={saving === 'limit'}
          onPress={() => { void save('limit', saveLimit); }}
        />
      </Card>
      {AVAILABLE_GOAL_TEMPLATES.map(template => {
        const added = active.some(goal => goal.redMeanTitle === template.redMeanTitle);
        const title = t(`goals.templates.${template.id}.title`);
        const description = t(`goals.templates.${template.id}.description`);
        const { type, target, difficulty, icon, redMeanTitle, redMeanDescription } = template;
        return (
          <Card key={template.id} title={title}>
            <Text style={body}>{description}</Text>
            <Button
              label={t(added ? 'goals.added' : 'goals.add', { title })}
              variant="secondary"
              disabled={added || (!!saving && saving !== template.id)}
              loading={saving === template.id}
              onPress={() => { void save(template.id, () => addGoal({ type, target, difficulty, icon, redMeanTitle, redMeanDescription, title, description, currentValue: 0 })); }}
            />
          </Card>
        );
      })}
      <Button label={t('common.cancel')} variant="secondary" onPress={onClose} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  // Wraps the stepper under the text on narrow screens or with large text.
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  label: { flexGrow: 1, flexShrink: 1, flexBasis: 120, fontSize: fontSize.bodyLarge },
});
