import React, { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Plus, Target } from 'lucide-react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { dailyLimitUsage, isManualOnlyGoal } from '@/lib/recordMetrics';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useQuickLog } from '@/components/home/useQuickLog';
import { DetectionReview } from '@/components/home/DetectionReview';
import { fontSize, space } from '@/components/ui/tokens';

const go = (pathname: string) => router.navigate({ pathname } as any);

export default function Home() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const { entries, getEntriesByDate, getWeeklySummary, getActiveGoals, getGoalProgress } = useData();

  // Re-render on focus and when the app returns, so "today" rolls over after midnight.
  const [, setTick] = useState(0);
  const quick = useQuickLog();
  const { dismiss } = quick;
  // Undo covers the log just made here; leaving Home ends it (entries can still be deleted in the log tab).
  useFocusEffect(useCallback(() => { setTick(n => n + 1); return dismiss; }, [dismiss]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') setTick(n => n + 1); });
    return () => sub.remove();
  }, []);

  const today = getEntriesByDate(new Date()).reduce((sum, e) => sum + e.count, 0);
  const week = getWeeklySummary().reduce((sum, d) => sum + d.cigarettes, 0);
  const goal = getActiveGoals()[0];
  const progress = goal ? getGoalProgress(goal) : null;

  const todayText = today > 0 ? t('home.today', { count: today }) : t('home.todayZero');
  const weekText = t('home.week', { count: week });
  const manual = !!goal && isManualOnlyGoal(goal);
  const limit = goal ? dailyLimitUsage(goal, entries, new Date()) : null;
  const percent = !goal || manual ? null : limit ? limit.percent : progress!.progress;
  const goalText = !goal ? ''
    : manual ? t('goals.manualOnly')
    : limit ? [t('home.limitUsed', { used: limit.used, limit: limit.limit }), limit.over > 0 ? t('home.limitOver', { count: limit.over }) : ''].filter(Boolean).join(' · ')
    : t('home.goalProgress', { current: progress!.current, target: progress!.target, percent: Math.round(progress!.progress) });

  const body = { color: colors.textSecondary, fontSize: fontSize.body };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('tabs.home')} subtitle={user?.nickname || user?.email || t('dashboard.guest')} />
      <ScrollView contentContainerStyle={styles.content}>
        <DetectionReview />
        <Card title={t('home.todayTitle')}>
          <View accessible accessibilityLabel={todayText} style={styles.today}>
            <Text style={[styles.hero, { color: colors.text }]}>{today}</Text>
            <Text style={[styles.unit, { color: colors.textSecondary }]}>{t('home.unit')}</Text>
          </View>
          {today === 0 ? <Text style={[body, { color: colors.text }]}>{t('home.todayZero')}</Text> : null}
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button label={t('home.quickLog')} icon={<Plus size={20} color={colors.onPrimary} />} loading={quick.busy} onPress={() => { void quick.log(); }} />
            </View>
            <View style={styles.action}>
              <Button label={t('home.details')} variant="secondary" onPress={() => router.navigate({ pathname: '/(tabs)/log', params: { add: '1' } } as any)} />
            </View>
          </View>
        </Card>
        {quick.failed ? <Banner tone="error" message={t(quick.failed === 'log' ? 'home.logFailed' : 'home.undoFailed')} /> : null}
        {quick.logged ? (
          <Banner tone="info" message={t('home.logged')} actions={[{ label: t('home.undo'), variant: 'secondary', disabled: quick.busy, onPress: () => { void quick.undo(); } }]} />
        ) : null}
        {goal ? (
          <Card title={goal.title} onPress={() => go('/(tabs)/goals')} accessibilityLabel={`${goal.title}. ${goalText}. ${t('tabs.goals')}`}>
            {percent === null ? null : <ProgressBar percent={percent} label={goal.title} text={goalText} />}
            <Text style={body}>{goalText}</Text>
          </Card>
        ) : (
          <Card>
            <EmptyState
              icon={<Target size={32} color={colors.primary} />}
              title={t('dashboard.noActive')}
              action={{ label: t('home.chooseGoal'), variant: 'secondary', onPress: () => go('/(tabs)/goals') }}
            />
          </Card>
        )}
        <Card title={t('home.weekTitle')} onPress={() => go('/(tabs)/history')} accessibilityLabel={`${weekText}. ${t('tabs.history')}`}>
          <Text style={[styles.value, { color: colors.text }]}>{weekText}</Text>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  today: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  hero: { fontSize: fontSize.hero, fontWeight: '700' },
  unit: { fontSize: fontSize.bodyLarge },
  // Wraps to two rows when large text no longer fits side by side.
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  action: { flexGrow: 1, flexBasis: 130 },
  value: { fontSize: fontSize.title, fontWeight: '700' },
});
