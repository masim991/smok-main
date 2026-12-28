import React, { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { useGoalProgress } from '@/components/goals/useGoalProgress';
import { goalText as savedGoalText } from '@/lib/goalTemplates';
import { weekToDateChange } from '@/lib/recordMetrics';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useQuickLog } from '@/components/home/useQuickLog';
import { DetectionReview } from '@/components/home/DetectionReview';
import { fontSize, space } from '@/components/ui/tokens';

const go = (pathname: string) => router.navigate({ pathname } as any);

export default function Home() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const { entries, getEntriesByDate, getWeeklySummary, getActiveGoals } = useData();
  const goalProgress = useGoalProgress();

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
  const [goal, ...otherGoals] = getActiveGoals();
  const progress = goal ? goalProgress(goal) : null;
  const goalTitle = goal ? savedGoalText(goal, t).title : '';
  const change = weekToDateChange(entries, new Date());

  const weekText = t('home.week', { count: week });
  const changeText = change === null ? '' : change === 0 ? t('home.weekSame') : t(change < 0 ? 'home.weekFewer' : 'home.weekMore', { count: Math.abs(change) });
  const moreGoals = otherGoals.length ? t('home.moreGoals', { count: otherGoals.length }) : '';

  const body = { color: colors.textSecondary, fontSize: fontSize.body };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('tabs.home')} subtitle={user?.nickname || user?.email || t('dashboard.guest')} />
      <ScrollView contentContainerStyle={styles.content}>
        <DetectionReview onAccept={quick.offerUndo} />
        <Card title={t('home.todayTitle')}>
          <View accessible accessibilityLabel={`${today} ${t('home.unit', { count: today })}`} style={styles.today}>
            <Text style={[styles.hero, { color: colors.text }]}>{today}</Text>
            <Text style={[styles.unit, { color: colors.textSecondary }]}>{t('home.unit', { count: today })}</Text>
          </View>
          {today === 0 ? <Text style={[body, { color: colors.text }]}>{t('home.todayZero')}</Text> : null}
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button label={t('home.quickLog')} loading={quick.busy} onPress={() => { void quick.log(); }} />
            </View>
            <View style={styles.action}>
              <Button label={t('home.details')} variant="secondary" onPress={() => router.navigate({ pathname: '/(tabs)/log', params: { add: String(Date.now()) } } as any)} />
            </View>
          </View>
        </Card>
        {quick.failed ? <Banner tone="error" message={t(quick.failed === 'log' ? 'home.logFailed' : 'home.undoFailed')} /> : null}
        {quick.logged ? (
          <Banner tone="info" message={t('home.logged', { count: quick.logged })} actions={[{ label: t('home.undo'), variant: 'secondary', disabled: quick.busy, onPress: () => { void quick.undo(); } }]} />
        ) : null}
        {goal ? (
          <Card title={goalTitle} onPress={() => go('/(tabs)/goals')} accessibilityLabel={[goalTitle, progress!.text, moreGoals, t('tabs.goals')].filter(Boolean).join('. ')}>
            {progress!.percent === null ? null : <ProgressBar percent={progress!.percent} over={progress!.over} />}
            <Text style={[body, progress!.over && { color: colors.error, fontWeight: '700' }]}>{progress!.text}</Text>
            {moreGoals ? <Text style={body}>{moreGoals}</Text> : null}
          </Card>
        ) : (
          <Card>
            <Text style={{ color: colors.text, fontSize: fontSize.bodyLarge }}>{t('dashboard.noActive')}</Text>
            <Button label={t('goals.choose')} variant="secondary" onPress={() => router.navigate({ pathname: '/(tabs)/goals', params: { choose: String(Date.now()) } } as any)} />
          </Card>
        )}
        <Card title={t('home.weekTitle')} onPress={() => go('/(tabs)/history')} accessibilityLabel={[t('home.weekTitle'), weekText, changeText, t('tabs.history')].filter(Boolean).join('. ')}>
          <Text style={[styles.value, { color: colors.text }]}>{weekText}</Text>
          {changeText ? <Text style={body}>{changeText}</Text> : null}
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
