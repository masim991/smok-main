import { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useData } from '@/components/contexts/DataContext';
import type { Goal, GoalType } from '@/components/contexts/DataContext';
import { AVAILABLE_GOAL_TEMPLATES } from '@/lib/goalTemplates';
import { entriesOnDay } from '@/lib/recordMetrics';
import { useTranslation } from 'react-i18next';
import { styles } from '@/components/goals/goalStyles';
import { GoalCard } from '@/components/goals/GoalCard';
import { GoalSelection } from '@/components/goals/GoalSelection';
import {
  Trophy,
  TrendingDown,
  Calendar as CalendarIcon,
  Plus,
  Target,
  Flame
} from 'lucide-react-native';

function GoalsTab() {
  const { colors } = useTheme();
  const { goals, entries } = useData();
  const { t } = useTranslation();
  const [showGoalSelection, setShowGoalSelection] = useState(false);
  const [activeTab, setActiveTab] = useState<'active' | 'completed'>('active');

  const activeGoals = goals.filter((g: Goal) => g.status === 'active');
  const completedGoals = goals.filter((g: Goal) => g.status === 'completed');

  const availableTemplates = AVAILABLE_GOAL_TEMPLATES;

  const getMotivationalMessage = () => {
    const activeCount = activeGoals.length;
    const completedCount = completedGoals.length;
    const todayEntries = entriesOnDay(entries, new Date());
    const todayCount = todayEntries.reduce((sum, e) => sum + e.count, 0);


    if (activeCount === 0 && completedCount === 0) {
      return t('goals.motivation.startJourney');
    }

    if (activeCount > 0) {
      if (todayCount === 0) {
        return t('goals.motivation.activeNoFailures', { count: activeCount });
      }
      return t('goals.motivation.activeKeepGoing', { count: activeCount });
    }

    return t('goals.motivation.completed', { count: completedCount });
  };

  const openGoalSelection = () => {
    console.log('Opening goal selection, available templates:', availableTemplates.length);
    setShowGoalSelection(true);
  };

  const getGoalIcon = (type: GoalType) => {
    switch (type) {
      case 'reduction': return TrendingDown;
      case 'smoke_free_days': return CalendarIcon;
      case 'streak': return Flame;
      case 'milestone': return Trophy;
      default: return Target;
    }
  };

  const renderGoals = () => {
    const goalsToShow = activeTab === 'active' ? activeGoals : completedGoals;

    if (goalsToShow.length === 0) {
      return (
        <View style={styles.emptyState}>
          <View style={{ marginBottom: 16 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {activeTab === 'active' ? <Target size={48} color={colors.primary} /> : <Trophy size={48} color={colors.primary} />}
          </View>
          <Text style={[styles.emptyStateTitle, { color: colors.text }]}>
            {activeTab === 'active'
              ? t('goals.empty.noActive')
              : t('goals.empty.noCompleted')}
          </Text>
          <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>
            {activeTab === 'active'
              ? (availableTemplates.length > 0
                ? t('goals.empty.chooseGoals')
                : t('goals.empty.allGoalsTried'))
              : t('goals.empty.completeToSee')}
          </Text>
          {activeTab === 'active' && availableTemplates.length > 0 && (
            <TouchableOpacity
              style={[
                styles.addButton,
                {
                  backgroundColor: colors.primary,
                  marginTop: 20,
                  borderWidth: 0,
                  borderColor: 'transparent'
                }
              ]}
              onPress={openGoalSelection}
            >
              <Plus size={20} color={colors.onPrimary} />
              <Text style={[
                styles.addButtonText,
                { color: colors.onPrimary }
              ]}>
                {t('goals.buttons.chooseGoals')}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    return (
      <View style={styles.goalsList}>
        {goalsToShow.map(goal => <GoalCard key={goal.id} goal={goal} />)}
        {activeTab === 'active' && availableTemplates.length > 0 && (
          <TouchableOpacity
            style={[styles.addGoalButton, { borderColor: colors.primary }]}
            onPress={openGoalSelection}
          >
            <Plus size={24} color={colors.primary} />
            <Text style={[styles.addGoalButtonText, { color: colors.primary }]}>
              {t('goals.buttons.addAnotherGoal')}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[
        styles.header,
        {
          backgroundColor: colors.surface,
          borderBottomWidth: 0,
          borderBottomColor: 'transparent',
        }
      ]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text }]}>
              {t('goals.title')}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {getMotivationalMessage()}
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.addHeaderButton,
              {
                backgroundColor: colors.primary,
                borderWidth: 0,
                borderColor: 'transparent',
              }
            ]}
            onPress={openGoalSelection}
          >
            <Plus size={20} color={colors.onPrimary} />
          </TouchableOpacity>
        </View>

      </View>

      {/* Enhanced Goal Selection */}
      {showGoalSelection && (
        <GoalSelection setShowGoalSelection={setShowGoalSelection} />
      )}

      {!showGoalSelection && (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        >
        {activeGoals.length > 0 || completedGoals.length > 0 ? (
          <>
            <View style={[
              styles.tabsContainer,
              {
                backgroundColor: colors.background + '20',
                borderWidth: 0,
                borderColor: 'transparent',
              }
            ]}>
              <TouchableOpacity
                style={[
                  styles.tab,
                  activeTab === 'active' && { backgroundColor: colors.primary }
                ]}
                onPress={() => setActiveTab('active')}
              >
                <Text style={[
                  styles.tabText,
                  { color: activeTab === 'active' ? colors.onPrimary : colors.text }
                ]}>
                  {t('goals.tabs.active')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.tab,
                  activeTab === 'completed' && { backgroundColor: colors.primary }
                ]}
                onPress={() => setActiveTab('completed')}
              >
                <Text style={[
                  styles.tabText,
                  { color: activeTab === 'completed' ? colors.onPrimary : colors.text }
                ]}>
                  {t('goals.tabs.completed')}
                </Text>
              </TouchableOpacity>
            </View>
            {renderGoals()}
          </>
        ) : (
          <View style={styles.emptyContainer}>
            {renderGoals()}
          </View>
        )}
        </ScrollView>
      )}

    </View>
  );
}

export default GoalsTab;
