import React, { useCallback, useEffect, useState, useMemo } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { X } from 'lucide-react-native';
import { Calendar as RNCalendar, DateObject, LocaleConfig } from 'react-native-calendars';
import { useData } from '@/components/contexts/DataContext';
import { useTranslation } from 'react-i18next';
import { AddEntryForm } from '@/components/log/AddEntryForm';
import { useDeleteUndo } from '@/components/log/useDeleteUndo';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { notify } from '@/components/ui/dialogs';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { fontSize, minTouch, space } from '@/components/ui/tokens';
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
  const { entries } = useData();
  const { deleted, dismiss, remove, undo } = useDeleteUndo();
  const { t, i18n } = useTranslation();
  const calendarLocale = i18n.language.startsWith('ko') ? 'ko' : '';
  LocaleConfig.defaultLocale = calendarLocale;
  // null follows today, so a screen left open past midnight does not log to yesterday.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const today = localDayKey(new Date());
  const selectedDate = pickedDate ?? today;
  useFocusEffect(useCallback(() => dismiss, [dismiss]));
  const [showAddModal, setShowAddModal] = useState(false);
  const { add } = useLocalSearchParams<{ add?: string }>();
  // Home opens the form with ?add=<tap time>, new on every tap. Clearing it keeps a web reload from opening the form again.
  useEffect(() => {
    if (!add) return;
    setPickedDate(null);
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
    return entriesOnDay(entries, new Date(`${selectedDate}T12:00:00`))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [entries, selectedDate]);

  const entryTime = (date: string) => new Date(date).toLocaleTimeString(i18n.language, { hour: 'numeric', minute: '2-digit' });
  const noteLines = (notes?: string) => {
    const { tags, source, text } = describeNote(notes);
    return [
      source ? t(`log.source.${source}`) : text,
      tags.map(tag => `${t(`triggers.${tag.kind}`)}: ${tag.value}`).join(' · '),
    ].filter(Boolean);
  };

  const attempt = async (action: () => Promise<void>, failure: string) => {
    try {
      await action();
    } catch {
      notify(t('common.error'), t(failure));
    }
  };

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
    legendRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.lg },
    legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    legendSwatch: { width: 14, height: 14, borderRadius: 7 },
    legendText: { fontSize: fontSize.body, color: colors.text },
    entryItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: space.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    entryBody: { flex: 1, gap: space.xs, marginRight: space.md },
    entryText: { color: colors.text, fontSize: fontSize.bodyLarge },
    entryDetail: { color: colors.textSecondary, fontSize: fontSize.body, lineHeight: 20 },
    noEntries: { color: colors.textSecondary, fontSize: fontSize.body, lineHeight: 20 },
    deleteButton: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('log.title')} subtitle={getMotivationalMessage()} />
      
      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Card>
          <RNCalendar
            key={`calendar-${theme}-${calendarLocale}`}
            monthFormat={calendarLocale === 'ko' ? "yyyy'년' MMMM" : 'MMMM yyyy'}
            onDayPress={(day: DateObject) => { dismiss(); setPickedDate(day.dateString === today ? null : day.dateString); }}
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
        </Card>

        <Card
          title={new Date(`${selectedDate}T12:00:00`).toLocaleDateString(i18n.language, {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        >
          {deleted ? (
            <Banner
              tone="info"
              message={t('log.deleted', { count: deleted.count })}
              actions={[{ label: t('home.undo'), variant: 'secondary', onPress: () => { void attempt(undo, 'home.undoFailed'); } }]}
            />
          ) : null}
          {selectedDateEntries.length === 0 ? (
            <Text style={styles.noEntries}>{t(selectedDate > today ? 'log.futureDay' : 'log.noEntries')}</Text>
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
                  onPress={() => { void attempt(() => remove(entry), 'log.removeError'); }}
                  accessibilityRole="button"
                  accessibilityLabel={`${entryTime(entry.date)} ${t('log.deleteEntry', { count: entry.count })}`}
                  style={styles.deleteButton}
                >
                  <X size={20} color={colors.error} />
                </TouchableOpacity>
              </View>
            ))
          )}
          <Button label={t('log.addButton')} disabled={selectedDate > today} onPress={() => { dismiss(); setShowAddModal(true); }} />
        </Card>
      </ScrollView>

      <AddEntryForm visible={showAddModal} day={selectedDate > today ? today : selectedDate} onClose={() => setShowAddModal(false)} />
    </View>
  );
}
