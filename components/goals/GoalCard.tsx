import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Check, CheckCircle } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useData } from '@/components/contexts/DataContext';
import type { Goal } from '@/components/contexts/DataContext';
import { isManualOnlyGoal } from '@/lib/recordMetrics';
import { styles } from '@/components/goals/goalStyles';
import { difficultyColor } from '@/components/goals/goalHelpers';

// One goal card. Body moved verbatim from renderGoalCard in the goals screen; the key moved to the caller.
export function GoalCard({ goal }: { goal: Goal }) {
  const { colors } = useTheme();
  const { completeGoal, getGoalProgress } = useData();
  const { t } = useTranslation();
  const calculateGoalProgress = (goal: Goal): number => {
    return getGoalProgress(goal).progress;
  };

  const getDifficultyColor = (difficulty: string) => difficultyColor(difficulty, colors);

    const progress = calculateGoalProgress(goal);
    const manualOnly = isManualOnlyGoal(goal);

    return (
      <View
        style={[
          styles.goalCard,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: 1,
            // Ensure theme isolation
            shadowColor: '#000',
            shadowOpacity: 0.1,
          },
          goal.status === 'completed' && styles.completedGoalCard,
        ]}
      >
        <View style={styles.goalHeader}>
          <View style={[
            styles.iconContainer,
            {
              backgroundColor: colors.primary + '20',
              borderWidth: 0,
              borderColor: 'transparent',
            }
          ]}>
            <Text style={{ fontSize: 20 }}>{goal.icon}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.goalTitle, { color: colors.text }]}>
              {goal.title}
            </Text>
            <Text style={[styles.goalDescription, { color: colors.textSecondary }]}>
              {goal.description}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <View style={[
                styles.difficultyBadge,
                {
                  backgroundColor: getDifficultyColor(goal.difficulty) + '20',
                  borderColor: getDifficultyColor(goal.difficulty),
                }
              ]}>
                <Text style={[
                  styles.difficultyText,
                  { color: colors.text } // colored text on its own tint fell below 4.5:1; border and tint keep the cue
                ]}>
                  {t(`goals.difficulty.${goal.difficulty}`, { defaultValue: goal.difficulty })}
                </Text>
              </View>
              {goal.status === 'active' && (
                <Text style={[styles.goalStatus, { color: colors.primary, marginLeft: 8 }]}>
                  {t('goals.status.active')}
                </Text>
              )}
            </View>
          </View>
          <TouchableOpacity
            onPress={() => completeGoal(goal.id)}
            style={[
              styles.completeButton,
              {
                backgroundColor: goal.status === 'completed' ? 'transparent' : colors.primary,
                borderColor: colors.primary,
                borderWidth: 2,
              }
            ]}
            disabled={goal.status === 'completed'}
          >
            {goal.status === 'completed' ? (
              <CheckCircle size={20} color={colors.primary} />
            ) : (
              <Check size={20} color={colors.onPrimary} />
            )}
          </TouchableOpacity>
        </View>

        <View style={{ marginTop: 16 }}>
          {manualOnly && <Text style={{ color: colors.textSecondary, marginBottom: 8 }}>{t('goals.manualOnly')}</Text>}
          {!manualOnly && <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              {t('goals.progress', { current: goal.currentValue, target: goal.target })}
            </Text>
            <Text style={{
              color: progress >= 100 ? colors.success : colors.primary,
              fontSize: 12,
              fontWeight: '600'
            }}>
              {Math.round(progress)}%
            </Text>
          </View>
          <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
            <View
              style={{
                width: `${Math.min(100, progress)}%`,
                height: '100%',
                backgroundColor: progress >= 100 ? colors.success : colors.primary,
                borderRadius: 4,
              }}
            />
          </View>
          </>}
          {goal.status === 'completed' && goal.completedAt && (
            <Text style={{
              color: colors.success,
              fontSize: 12,
              marginTop: 8,
              fontWeight: '600'
            }}>
              {t('goals.completed')} {new Date(goal.completedAt).toLocaleDateString()}
            </Text>
          )}
        </View>
      </View>
    );
}
