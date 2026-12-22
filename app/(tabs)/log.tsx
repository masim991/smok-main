import React, { useEffect, useState, useMemo } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { X } from 'lucide-react-native';
import { Calendar as RNCalendar, DateObject, LocaleConfig } from 'react-native-calendars';
import { useData } from '@/components/contexts/DataContext';
import { useTranslation } from 'react-i18next';
import { AddEntryForm } from '@/components/log/AddEntryForm';
import { notify } from '@/components/ui/dialogs';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { describeNote } from '@/lib/entryNotes';
import { dailyCounts, entriesOnDay, localDayKey } from '@/lib/recordMetrics';

// The calendar ships English names only; they are shown and read out for every day.
const KO_DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const KO_MONTHS = Array.from({ length: 12 }, (_, i) => `${i + 1}월`);
LocaleConfig.locales.ko = {
  monthNames: KO_MONTHS,
  monthNamesShort: KO_MONTHS,
  dayNames: KO_DAYS.map(d => `${d}요일`),
  dayNamesShort: KO_DAYS,
  today: '오늘',
  formatAccessibilityLabel: "yyyy'년' MMMM d'일' dddd",
};

export default function LogTab() {
  const { colors, theme } = useTheme();
  const { entries, removeEntry } = useData();
  const { t, i18n } = useTranslation();
  const calendarLocale = i18n.language.startsWith('ko') ? 'ko' : '';
  LocaleConfig.defaultLocale = calendarLocale;
  const [selectedDate, setSelectedDate] = useState<string>(localDayKey(new Date()));
  const [showAddModal, setShowAddModal] = useState(false);
  const { add } = useLocalSearchParams<{ add?: string }>();
  // Home opens the form with ?add=<tap time>, new on every tap. Clearing it keeps a web reload from opening the form again.
  useEffect(() => {
    if (!add) return;
    setShowAddModal(true);
    router.setParams({ add: undefined } as any);
  }, [add]);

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
        accessibilityLabel: t('log.cigarettesCount', { count }),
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
        accessibilityLabel: [t('log.cigarettesCount', { count: entriesByDate.get(selectedDate) ?? 0 }), t('log.selectedDay')].join(', '),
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
  }, [entries, selectedDate, colors, t]);

  // Get entries for selected date
  const selectedDateEntries = useMemo(() => {
    if (!selectedDate) return [];
    return entriesOnDay(entries, new Date(`${selectedDate}T12:00:00`));
  }, [entries, selectedDate]);

  const entryTime = (date: string) => new Date(date).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const noteLines = (notes?: string) => {
    const { tags, source, text } = describeNote(notes);
    return [
      source ? t(`log.source.${source}`) : text,
      tags.map(tag => `${t(`triggers.${tag.kind}`)}: ${tag.value}`).join(' · '),
    ].filter(Boolean);
  };

  const handleRemoveEntry = async (id: string) => {
    try {
      await removeEntry(id);
    } catch (error) {
      notify(t('common.error'), t('log.removeError'));
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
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
    entryBody: { flex: 1, gap: 4, marginRight: 12 },
    entryText: { color: colors.text, fontSize: 16 },
    entryDetail: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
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
      <ScreenHeader title={t('log.title')} subtitle={getMotivationalMessage()} />
      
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
            key={`calendar-${theme}-${calendarLocale}`}
            monthFormat={calendarLocale === 'ko' ? "yyyy'년' MMMM" : 'MMMM yyyy'}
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
                <View style={styles.entryBody}>
                  <Text style={styles.entryText}>
                    {t('log.cigarettesCount', { count: entry.count })} · {entryTime(entry.date)}
                  </Text>
                  {noteLines(entry.notes).map(line => <Text key={line} style={styles.entryDetail}>{line}</Text>)}
                </View>
                <TouchableOpacity 
                  onPress={() => handleRemoveEntry(entry.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${entryTime(entry.date)} ${t('log.deleteEntry', { count: entry.count })}`}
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

      <AddEntryForm visible={showAddModal} onClose={() => setShowAddModal(false)} />
    </View>
  );
}
