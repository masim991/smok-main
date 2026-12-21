import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, Alert } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { Calendar as CalendarIcon, Plus, Minus, X } from 'lucide-react-native';
import { Calendar as RNCalendar, DateObject } from 'react-native-calendars';
import { useData } from '@/components/contexts/DataContext';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { dailyCounts, entriesOnDay, localDayKey } from '@/lib/recordMetrics';

export default function LogTab() {
  const { colors, theme } = useTheme();
  const { entries, addEntry, removeEntry, getEntriesByDate } = useData();
  const { t } = useTranslation();
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState<string>(localDayKey(new Date()));
  const [showAddModal, setShowAddModal] = useState(false);
  const [smokeCount, setSmokeCount] = useState('1');
  const [emotion, setEmotion] = useState('');
  const [contextText, setContextText] = useState('');
  const [place, setPlace] = useState('');

  const getMotivationalMessage = () => {
    const todayEntries = entriesOnDay(entries, new Date());
    const todayCount = todayEntries.reduce((sum, e) => sum + e.count, 0);
    
    if (todayCount === 0) {
      return t('log.noFailures');
    }
    
    return t('log.loggedToday', { count: todayCount });
  };

  // Marked dates for the calendar
  const markedDates = useMemo(() => {
    const marks: Record<string, any> = {};
    
    // Group entries by date
    const entriesByDate = dailyCounts(entries);
    
    // Create marked dates
    entriesByDate.forEach((count, date) => {
      let markedColor;
      if (count === 0) {
        markedColor = colors.success;
      } else if (count <= 3) {
        markedColor = colors.warning;
      } else {
        markedColor = colors.error;
      }
      
      marks[date] = {
        selected: true,
        selectedColor: markedColor,
        customStyles: {
          container: {
            borderRadius: 12,
          },
          text: {
            color: colors.onStatus, // every count fills the day with a status color
            fontWeight: 'bold',
          },
        },
      };
    });
    
    // Add selected date
    if (selectedDate) {
      marks[selectedDate] = {
        ...marks[selectedDate],
        selected: true,
        selectedColor: colors.primary,
        customStyles: {
          ...marks[selectedDate]?.customStyles,
          container: {
            borderRadius: 12,
            borderWidth: 2,
            borderColor: colors.background,
          },
          text: {
            color: colors.onPrimary,
            fontWeight: 'bold',
          },
        },
      };
    }
    
    return marks;
  }, [entries, selectedDate, theme, colors]);

  // Get entries for selected date
  const selectedDateEntries = useMemo(() => {
    if (!selectedDate) return [];
    return entriesOnDay(entries, new Date(`${selectedDate}T12:00:00`));
  }, [entries, selectedDate]);

  const handleAddSmoke = async () => {
    const count = parseInt(smokeCount, 10);
    if (isNaN(count) || count <= 0) {
      Alert.alert(t('log.invalidCountTitle'), t('log.invalidCountBody'));
      return;
    }
    
    try {
      const tagParts: string[] = [];
      if (emotion.trim()) tagParts.push(`e=${emotion.trim()}`);
      if (contextText.trim()) tagParts.push(`c=${contextText.trim()}`);
      if (place.trim()) tagParts.push(`p=${place.trim()}`);
      const noteTag = tagParts.length > 0 ? `[trg] ${tagParts.join(';')}` : undefined;

      await addEntry(count, noteTag);

      // Try to upsert trigger record to Supabase (safe fallback)
      if ((emotion || contextText || place) && user) {
        try {
          const { error: triggerError } = await supabase.from('triggers').insert({
            user_id: user.id,
            date: new Date().toISOString(),
            emotion: emotion || null,
            context: contextText || null,
            place: place || null,
          });
          if (triggerError) throw triggerError;
        } catch (e) {
          Alert.alert(t('common.error'), `${t('sync.triggerFailed')} ${e instanceof Error ? e.message : String(e)}`);
        }
      }

      setSmokeCount('1');
      setEmotion('');
      setContextText('');
      setPlace('');
      setShowAddModal(false);
    } catch (error) {
      Alert.alert(t('common.error'), t('log.addError'));
    }
  };

  const handleRemoveEntry = async (id: string) => {
    try {
      await removeEntry(id);
    } catch (error) {
      Alert.alert(t('common.error'), t('log.removeError'));
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      paddingTop: 60,
      paddingHorizontal: 24,
      paddingBottom: 24,
      backgroundColor: colors.surface,
    },
    title: {
      fontSize: 28,
      fontWeight: '700',
      color: colors.text,
      marginBottom: 8,
    },
    subtitle: {
      fontSize: 16,
      color: colors.textSecondary,
      lineHeight: 22,
      fontWeight: '500',
    },
    content: {
      flex: 1,
    },
    legendRow: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 12 },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    legendSwatch: { width: 14, height: 14, borderRadius: 7 },
    legendText: { fontSize: 12, color: colors.text },
    calendarContainer: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      margin: 16,
      padding: 16,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    entriesContainer: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      margin: 16,
      padding: 16,
    },
    entryItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    entryText: {
      color: colors.text,
      fontSize: 16,
    },
    modalOverlay: {
      flex: 1,
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.5)',
      padding: 20,
    },
    modalContent: {
      backgroundColor: colors.surface,
      borderRadius: 16,
      padding: 24,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 20,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: '600',
      color: colors.text,
    },
    inputContainer: {
      marginBottom: 20,
    },
    inputLabel: {
      color: colors.text,
      marginBottom: 8,
      fontSize: 16,
    },
    input: {
      backgroundColor: colors.background,
      borderRadius: 8,
      padding: 12,
      color: colors.text,
      fontSize: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    button: {
      backgroundColor: colors.primary,
      borderRadius: 8,
      padding: 16,
      alignItems: 'center',
      marginTop: 8,
    },
    buttonText: {
      color: colors.onPrimary,
      fontSize: 16,
      fontWeight: '600',
    },
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={styles.title}>📅 {t('log.title')}</Text>
        <Text style={styles.subtitle}>{getMotivationalMessage()}</Text>
      </View>
      
      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={{ 
          paddingBottom: 100, // Proper padding for tab bar
        }}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View style={styles.calendarContainer}>
          <RNCalendar
            key={`calendar-${theme}`}
            onDayPress={(day: DateObject) => setSelectedDate(day.dateString)}
            markedDates={markedDates}
            theme={{
              backgroundColor: colors.surface,
              calendarBackground: colors.surface,
              textSectionTitleColor: colors.text,
              selectedDayBackgroundColor: colors.primary,
              selectedDayTextColor: colors.onPrimary,
              todayTextColor: colors.primary,
              dayTextColor: colors.text,
              textDisabledColor: colors.textSecondary,
              dotColor: colors.primary,
              selectedDotColor: colors.onPrimary,
              arrowColor: colors.primary,
              monthTextColor: colors.text,
              textDayFontWeight: '500',
              textMonthFontWeight: 'bold',
              textDayHeaderFontWeight: '500',
              textDayFontSize: 14,
              textMonthFontSize: 16,
              textDayHeaderFontSize: 12,
              todayBackgroundColor: colors.surface,
              todayButtonTextColor: colors.primary,
            } as any}
          />
          {/* Color is paired with text so day status is not color-only. */}
          <View style={styles.legendRow}>
            {[{ color: colors.warning, label: t('log.legend.light') }, { color: colors.error, label: t('log.legend.heavy') }].map(item => (
              <View key={item.label} style={styles.legendItem}>
                <View style={[styles.legendSwatch, { backgroundColor: item.color }]} />
                <Text style={styles.legendText}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.entriesContainer}>
          <Text style={[{ color: colors.text, marginBottom: 16, fontSize: 18, fontWeight: '600' }]}>
            {new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </Text>
          
          {selectedDateEntries.length === 0 ? (
            <Text style={{ color: colors.textSecondary, textAlign: 'center', marginVertical: 16 }}>
              {t('log.noEntries')}
            </Text>
          ) : (
            selectedDateEntries.map(entry => (
              <View key={entry.id} style={styles.entryItem}>
                <Text style={styles.entryText}>
                  {t('log.cigarettesCount', { count: entry.count })}
                  {entry.notes && `: ${entry.notes}`}
                </Text>
                <TouchableOpacity 
                  onPress={() => handleRemoveEntry(entry.id)}
                  accessibilityRole="button"
                  accessibilityLabel={t('log.deleteEntry', { count: entry.count })}
                  style={{
                    minWidth: 44,
                    minHeight: 44,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 22,
                    backgroundColor: colors.error + '20',
                  }}
                >
                  <X size={16} color={colors.error} />
                </TouchableOpacity>
              </View>
            ))
          )}
          
          <TouchableOpacity 
            style={[
              styles.button, 
              { 
                backgroundColor: colors.primary,
                borderWidth: 0,
                borderColor: 'transparent'
              }
            ]}
            onPress={() => setShowAddModal(true)}
          >
            <Text style={[
              styles.buttonText,
              { color: colors.onPrimary }
            ]}>
              {t('log.addButton')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Add Smoke Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {t('log.addButton')}
              </Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <X size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>
                {t('log.howMany')}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <TouchableOpacity 
                  style={{ 
                    padding: 12, 
                    backgroundColor: colors.background, 
                    borderTopLeftRadius: 8, 
                    borderBottomLeftRadius: 8,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                  onPress={() => setSmokeCount(prev => Math.max(1, parseInt(prev) - 1).toString())}
                >
                  <Minus size={20} color={colors.text} />
                </TouchableOpacity>
                <TextInput
                  style={[styles.input, { textAlign: 'center', borderLeftWidth: 0, borderRightWidth: 0, borderRadius: 0 }]}
                  value={smokeCount}
                  onChangeText={setSmokeCount}
                  keyboardType="numeric"
                  selectTextOnFocus
                />
                <TouchableOpacity 
                  style={{ 
                    padding: 12, 
                    backgroundColor: colors.background, 
                    borderTopRightRadius: 8, 
                    borderBottomRightRadius: 8,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                  onPress={() => setSmokeCount(prev => (parseInt(prev) + 1).toString())}
                >
                  <Plus size={20} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>
            
            {/* Trigger inputs (optional) inside modal */}
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('triggers.emotion')}</Text>
              <TextInput
                style={styles.input}
                value={emotion}
                onChangeText={setEmotion}
                placeholder={t('triggers.emotionPh')}
                placeholderTextColor={colors.textSecondary}
              />
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('triggers.context')}</Text>
              <TextInput
                style={styles.input}
                value={contextText}
                onChangeText={setContextText}
                placeholder={t('triggers.contextPh')}
                placeholderTextColor={colors.textSecondary}
              />
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('triggers.place')}</Text>
              <TextInput
                style={styles.input}
                value={place}
                onChangeText={setPlace}
                placeholder={t('triggers.placePh')}
                placeholderTextColor={colors.textSecondary}
              />
            </View>

            <TouchableOpacity 
              style={[
                styles.button, 
                { 
                  backgroundColor: colors.primary,
                  borderWidth: 0,
                  borderColor: 'transparent'
                }
              ]}
              onPress={handleAddSmoke}
            >
              <Text style={[
                styles.buttonText,
                { color: colors.onPrimary }
              ]}>
                {t('log.logEntry')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
