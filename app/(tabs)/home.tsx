import React, { useCallback, useEffect, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Plus, Target } from 'lucide-react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { isManualOnlyGoal } from '@/lib/recordMetrics';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { DetectionReview } from '@/components/home/DetectionReview';
import { fontSize, space } from '@/components/ui/tokens';

const go = (pathname: string) => router.navigate({ pathname } as any);

export default function Home() {
  const { colors } = useTheme();
  const { user } = useAuth();
  const { t } = useTranslation();
  const { getEntriesByDate, getWeeklySummary, getActiveGoals, getGoalProgress } = useData();

  // Re-render on focus and when the app returns, so "today" rolls over after midnight.
  const [, setTick] = useState(0);
  useFocusEffect(useCallback(() => { setTick(n => n + 1); }, []));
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
  const goalText = !goal ? '' : isManualOnlyGoal(goal)
    ? t('goals.manualOnly')
    : t('home.goalProgress', { current: progress!.current, target: progress!.target, percent: Math.round(progress!.progress) });

  const body = { color: colors.textSecondary, fontSize: fontSize.body };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{t('tabs.home')}</Text>
        <Text style={body}>{user?.nickname || user?.email || t('dashboard.guest')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <DetectionReview />
        <Card title={t('home.todayTitle')} onPress={() => go('/(tabs)/log')} accessibilityLabel={`${todayText}. ${t('tabs.log')}`}>
          <Text style={[styles.value, { color: colors.text }]}>{todayText}</Text>
        </Card>
        <Button label={t('home.addLog')} icon={<Plus size={20} color={colors.onPrimary} />} onPress={() => go('/(tabs)/log')} />
        {goal ? (
          <Card title={t('dashboard.activeGoals')} onPress={() => go('/(tabs)/goals')} accessibilityLabel={`${goal.title}. ${goalText}. ${t('tabs.goals')}`}>
            <Text style={[styles.value, { color: colors.text }]}>{goal.title}</Text>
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
  header: { paddingTop: 60, paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.xs },
  title: { fontSize: fontSize.display, fontWeight: '700' },
  content: { padding: space.lg, gap: space.md, paddingBottom: space.xxl },
  value: { fontSize: fontSize.title, fontWeight: '700' },
});
