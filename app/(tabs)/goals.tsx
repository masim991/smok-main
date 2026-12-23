import { useCallback, useEffect, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Target } from 'lucide-react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useData } from '@/components/contexts/DataContext';
import { GoalCard } from '@/components/goals/GoalCard';
import { GoalSelection } from '@/components/goals/GoalSelection';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Segmented } from '@/components/ui/Segmented';
import { space } from '@/components/ui/tokens';

export default function GoalsTab() {
  const { colors } = useTheme();
  const { goals } = useData();
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState(false);
  const [tab, setTab] = useState<'active' | 'completed'>('active');
  const { choose } = useLocalSearchParams<{ choose?: string }>();
  // Home opens the picker with ?choose=<tap time>; clearing it keeps a web reload from opening it again.
  useEffect(() => {
    if (!choose) return;
    setChoosing(true);
    router.setParams({ choose: undefined } as any);
  }, [choose]);

  // The picker is not a route of its own, so Android's back button would otherwise leave the tab.
  useFocusEffect(useCallback(() => {
    if (!choosing) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { setChoosing(false); return true; });
    return () => back.remove();
  }, [choosing]));

  const shown = goals.filter(goal => goal.status === tab);
  const hasEnded = goals.some(goal => goal.status === 'completed');
  const open = () => setChoosing(true);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t(choosing ? 'goals.choose' : 'goals.title')} />
      {choosing ? (
        <GoalSelection onClose={() => { setChoosing(false); setTab('active'); }} />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {hasEnded ? (
            <Segmented
              value={tab}
              options={[{ value: 'active', label: t('goals.tabs.active') }, { value: 'completed', label: t('goals.tabs.completed') }]}
              onChange={setTab}
              accessibilityLabel={t('goals.title')}
            />
          ) : null}
          {shown.map(goal => <GoalCard key={goal.id} goal={goal} onChangeLimit={open} />)}
          {shown.length > 0 ? (
            tab === 'active' ? <Button label={t('goals.choose')} variant="secondary" onPress={open} /> : null
          ) : tab === 'active' ? (
            <EmptyState
              icon={<Target size={32} color={colors.primary} />}
              title={t('goals.empty.active')}
              body={t('goals.empty.body')}
              action={{ label: t('goals.choose'), onPress: open }}
            />
          ) : (
            <EmptyState icon={null} title={t('goals.empty.ended')} />
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
});
