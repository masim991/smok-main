import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { Check, Target, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useData } from '@/components/contexts/DataContext';
import { AVAILABLE_GOAL_TEMPLATES } from '@/lib/goalTemplates';
import { styles } from '@/components/goals/goalStyles';
import { difficultyColor } from '@/components/goals/goalHelpers';

// Template picker panel. JSX and handlers moved verbatim from the goals screen; it mounts only while open,
// so the selection starts empty each time (the screen no longer clears it before opening).
export function GoalSelection({ setShowGoalSelection }: { setShowGoalSelection: (show: boolean) => void }) {
  const { colors } = useTheme();
  const { addGoal } = useData();
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>([]);
  const availableTemplates = AVAILABLE_GOAL_TEMPLATES;

  const toggleTemplateSelection = (templateId: string) => {
    setSelectedTemplates(prev =>
      prev.includes(templateId)
        ? prev.filter(id => id !== templateId)
        : [...prev, templateId]
    );
  };

  const addSelectedGoals = async () => {
    setIsLoading(true);
    try {
      for (const templateId of selectedTemplates) {
        const template = AVAILABLE_GOAL_TEMPLATES.find(tpl => tpl.id === templateId);
        if (template) {
          const newGoal = {
            type: template.type,
            target: template.target,
            title: t(`goals.templates.${template.id}.title`),
            description: t(`goals.templates.${template.id}.description`),
            currentValue: 0,
            difficulty: template.difficulty,
            icon: template.icon,
            redMeanTitle: template.redMeanTitle,
            redMeanDescription: template.redMeanDescription,
          };
          await addGoal(newGoal);
        }
      }
      setShowGoalSelection(false);
      Alert.alert(
        t('goals.alerts.successTitle'),
        t('goals.alerts.addedBody', { count: selectedTemplates.length })
      );
    } catch (error) {
      console.error(error);
      Alert.alert(
        t('common.error'),
        t('goals.alerts.failedBody')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const getDifficultyColor = (difficulty: string) => difficultyColor(difficulty, colors);

  return (
        <View
          style={[
            styles.goalSelectionContainer,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: 1,
              shadowColor: '#000',
              shadowOpacity: 0.1,
            }
          ]}
        >
          <View style={styles.goalSelectionHeader}>
            <Text style={[styles.goalSelectionTitle, { color: colors.text }]}>
              {t('goals.select.title')}
            </Text>
            <TouchableOpacity
              onPress={() => setShowGoalSelection(false)}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              style={[styles.closeButton, { backgroundColor: colors.border }]}
            >
              <X size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.goalSelectionSubtitle, { color: colors.textSecondary }]}>
            {t('goals.select.subtitle')}
          </Text>

          <ScrollView
            style={styles.goalGridScrollView}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 16 }}
          >
            <View style={styles.goalGrid}>
              {availableTemplates.map((template) => {
                const isSelected = selectedTemplates.includes(template.id);
                return (
                  <TouchableOpacity
                    key={template.id}
                    style={[
                      styles.goalOptionCard,
                      {
                        borderColor: isSelected ? colors.primary : colors.border,
                        backgroundColor: isSelected ? `${colors.primary}15` : colors.background,
                        borderWidth: isSelected ? 2 : 1,
                        shadowColor: isSelected ? colors.primary : '#000',
                        shadowOpacity: isSelected ? 0.2 : 0.05,
                      }
                    ]}
                    onPress={() => toggleTemplateSelection(template.id)}
                  >
                    <View style={styles.goalCardHeader}>
                      <View style={[
                        styles.goalIconContainer,
                        {
                          backgroundColor: isSelected ? `${colors.primary}25` : `${colors.primary}10`,
                          borderColor: isSelected ? colors.primary : 'transparent',
                          borderWidth: isSelected ? 1 : 0,
                        }
                      ]}>
                        <Text style={styles.goalIcon}>{template.icon}</Text>
                      </View>
                      <View style={[
                        styles.difficultyBadge,
                        {
                          backgroundColor: getDifficultyColor(template.difficulty) + '20',
                          borderColor: getDifficultyColor(template.difficulty),
                        }
                      ]}>
                        <Text style={[
                          styles.difficultyText,
                          { color: colors.text } // colored text on its own tint fell below 4.5:1; border and tint keep the cue
                        ]}>
                          {t(`goals.difficulty.${template.difficulty}`, { defaultValue: template.difficulty })}
                        </Text>
                      </View>
                    </View>

                    <Text style={[styles.goalCardTitle, { color: colors.text }]}> 
                      {t(`goals.templates.${template.id}.title`)}
                    </Text>

                    <Text style={[styles.goalCardDescription, { color: colors.textSecondary }]}> 
                      {t(`goals.templates.${template.id}.description`)}
                    </Text>

                    <View style={styles.goalCardFooter}>
                      <Target size={14} color={colors.primary} style={{ marginRight: 4 }} />
                      <Text style={[styles.goalTarget, { color: colors.primary }]}>
                        {template.target} {template.type === 'reduction' && template.target > 10 ? t('goals.units.percent') :
                          template.type === 'streak' ? t('goals.units.days') :
                            template.type === 'smoke_free_days' ? t('goals.units.daysPerWeek') : t('goals.units.limit')}
                      </Text>

                      <View style={[
                        styles.selectionIndicator,
                        {
                          borderColor: isSelected ? colors.primary : colors.border,
                          backgroundColor: isSelected ? colors.primary : 'transparent',
                        }
                      ]}>
                        {isSelected && <Check size={14} color={colors.onPrimary} />}
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {selectedTemplates.length > 0 && (
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={[styles.cancelButton, { borderColor: colors.border }]}
                onPress={() => {
                  setSelectedTemplates([]);
                  setShowGoalSelection(false);
                }}
              >
                <Text style={[styles.cancelButtonText, { color: colors.text }]}>
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.activateButton,
                  {
                    backgroundColor: colors.primary,
                    borderWidth: 0,
                    borderColor: 'transparent',
                    paddingHorizontal: 14,
                    paddingVertical: 14,
                    flex: 2,
                  }
                ]}
                onPress={addSelectedGoals}
                disabled={isLoading}
              >
                <Text
                  style={[
                    styles.activateButtonText,
                    {
                      color: colors.onPrimary,
                      fontSize: 14,
                      textAlign: 'center',
                      lineHeight: 16,
                    }
                  ]}
                  numberOfLines={2}
                  adjustsFontSizeToFit
                >
                  {isLoading 
                    ? t('goals.buttons.adding')
                    : t('goals.buttons.addN', { count: selectedTemplates.length })}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
  );
}
