import React, { useEffect, useState, useMemo } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, useWindowDimensions } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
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
import { bodyLine, fontSize, minTouch, space } from '@/components/ui/tokens';
import type { SmokeEntry } from '@/lib/dataTypes';
import { noteLines } from '@/lib/entryNotes';
import { historyStats } from '@/lib/historyMetrics';
import { dailyCounts, dailyLimitUsage, entriesOnDay, localDayKey } from '@/lib/recordMetrics';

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
  const { entries, getActiveGoals } = useData();
  const { deleted, dismiss, remove, undo } = useDeleteUndo();
  const [saved, setSaved] = useState<{ count: number; date: string; edited?: boolean } | null>(null);
  const [editing, setEditing] = useState<SmokeEntry | null>(null);
  // The calendar ignores the phone's text size; seven columns leave room for 1.3 at most.
  const dayScale = Math.min(Math.max(useWindowDimensions().fontScale, 1), 1.3);
  const { t, i18n } = useTranslation();
  const calendarLocale = i18n.language.startsWith('ko') ? 'ko' : '';
  LocaleConfig.defaultLocale = calendarLocale;
  // null follows today, so a screen left open past midnight does not log to yesterday.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const today = localDayKey(new Date());
  const selectedDate = pickedDate ?? today;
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

  // A ring for a light day and a solid fill for a heavy one, so the two do not differ by color alone.
  const dayMarks = useMemo(() => ({
    light: { backgroundColor: theme === 'dark' ? '#451A03' : '#FEF3C7', borderWidth: 1, borderColor: colors.warning },
    heavy: { backgroundColor: colors.warning, borderWidth: 1, borderColor: colors.warning },
  }), [theme, colors]);

  // Days above the user's own limit, or their average without one, stand out; a fixed number would mark every day of a heavy smoker.
  const limits = getActiveGoals().flatMap(goal => dailyLimitUsage(goal, [], new Date())?.limit ?? []);
  const average = useMemo(() => historyStats(entries, new Date()).average, [entries, today]);
  const usual = limits.length ? Math.min(...limits) : Math.max(3, Math.round(average));

  const markedDates = useMemo(() => {
    const counts = dailyCounts(entries);
    const marks: Record<string, any> = {};
    for (const date of new Set([...counts.keys(), selectedDate])) {
      const count = counts.get(date) ?? 0;
      const selected = date === selectedDate;
      const label = t('log.cigarettesCount', { count });
      const status = count > usual ? dayMarks.heavy : count > 0 ? dayMarks.light : undefined;
      marks[date] = {
        accessibilityLabel: selected ? `${label}, ${t('log.selectedDay')}` : label,
        customStyles: {
          container: {
            borderRadius: minTouch / 2,
            ...status,
            ...(selected && (status ? { outlineWidth: 2, outlineOffset: 2, outlineStyle: 'solid', outlineColor: colors.primary } : { backgroundColor: colors.primary })),
          },
          text: {
            color: count > usual ? colors.onStatus : count > 0 ? colors.text : selected ? colors.onPrimary : colors.text,
            fontWeight: 'bold',
          },
        },
      };
    }
    return marks;
  }, [entries, selectedDate, colors, dayMarks, usual, t]);

  // Get entries for selected date
  const selectedDateEntries = useMemo(() => {
    if (!selectedDate) return [];
    return entriesOnDay(entries, new Date(`${selectedDate}T12:00:00`))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [entries, selectedDate]);

  const dayAndTime = (date: string) => new Date(date).toLocaleString(i18n.language, { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const entryTime = (date: string) => new Date(date).toLocaleTimeString(i18n.language, { hour: 'numeric', minute: '2-digit' });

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
    entryRow: { flex: 1, minHeight: minTouch, flexDirection: 'row', alignItems: 'center' },
    entryBody: { flex: 1, gap: space.xs, marginRight: space.md },
    entryText: { color: colors.text, fontSize: fontSize.bodyLarge },
    entryDetail: { color: colors.textSecondary, fontSize: fontSize.body, lineHeight: bodyLine },
    noEntries: { color: colors.textSecondary, fontSize: fontSize.body, lineHeight: bodyLine },
    editText: { color: colors.primary, fontSize: fontSize.body, fontWeight: '600' },
    add: { marginVertical: space.xs },
    notice: { paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.sm },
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
            key={`calendar-${theme}-${calendarLocale}-${dayScale}`}
            monthFormat={calendarLocale === 'ko' ? "yyyy'년' MMMM" : 'MMMM yyyy'}
            onDayPress={(day: DateObject) => { dismiss(); setSaved(null); setPickedDate(day.dateString === today ? null : day.dateString); }}
            markingType="custom"
            markedDates={markedDates}
            theme={{
              backgroundColor: colors.surface,
              calendarBackground: colors.surface,
              textSectionTitleColor: colors.text,
              selectedDayBackgroundColor: colors.primary,
              selectedDayTextColor: colors.onPrimary,
              todayTextColor: colors.primary,
              dayTextColor: colors.text,
              textDisabledColor: colors.placeholder,
              dotColor: colors.primary,
              selectedDotColor: colors.onPrimary,
              arrowColor: colors.primary,
              monthTextColor: colors.text,
              textDayFontWeight: '500',
              textMonthFontWeight: 'bold',
              textDayHeaderFontWeight: '500',
              textDayFontSize: 16 * dayScale,
              textMonthFontSize: 16 * dayScale,
              textDayHeaderFontSize: 14 * dayScale,
              todayBackgroundColor: colors.surface,
              todayButtonTextColor: colors.primary,
              weekVerticalMargin: 2,
              // 44 high; the width follows the column, which is narrower than 44 on small phones.
              'stylesheet.day.basic': {
                base: { width: '100%', maxWidth: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
                text: { fontSize: 16 * dayScale, fontWeight: '500', color: colors.text },
              },
            } as any}
          />
          {/* Color is paired with text so day status is not color-only. */}
          <View style={styles.legendRow}>
            {[{ mark: dayMarks.light, label: t(usual === 1 ? 'log.legend.one' : 'log.legend.light', { to: usual }) }, { mark: dayMarks.heavy, label: t('log.legend.heavy', { from: usual + 1 }) }].map(item => (
              <View key={item.label} style={styles.legendItem}>
                <View style={[styles.legendSwatch, item.mark]} />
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
          <View style={styles.add}>
            <Button label={t('log.addButton')} disabled={selectedDate > today} onPress={() => { dismiss(); setSaved(null); setShowAddModal(true); }} />
          </View>
          {selectedDateEntries.length === 0 ? (
            <Text style={styles.noEntries}>{t(selectedDate > today ? 'log.futureDay' : 'log.noEntries')}</Text>
          ) : (
            selectedDateEntries.map(entry => (
              <View key={entry.id} style={styles.entryItem}>
                <TouchableOpacity
                  style={styles.entryRow}
                  accessibilityRole="button"
                  accessibilityLabel={[`${t('log.cigarettesCount', { count: entry.count })}, ${entryTime(entry.date)}`, ...noteLines(entry.notes, t), t('log.edit')].join(', ')}
                  onPress={() => { setSaved(null); setEditing(entry); }}
                >
                <View style={styles.entryBody}>
                  <Text style={styles.entryText}>
                    {t('log.cigarettesCount', { count: entry.count })} · {entryTime(entry.date)}
                  </Text>
                  {noteLines(entry.notes, t).map(line => <Text key={line} style={styles.entryDetail}>{line}</Text>)}
                </View>
                <Text style={styles.editText}>{t('log.edit')}</Text>
                </TouchableOpacity>
              </View>
            ))
          )}
        </Card>
      </ScrollView>
      {/* Below the list, so it is in view for every row and does not move them. */}
      {saved || deleted.length > 0 ? (
        <View style={styles.notice}>
        {saved ? <Banner tone="info" message={t(saved.edited ? 'log.edited' : 'log.saved', { count: saved.count, when: dayAndTime(saved.date) })} /> : null}
        {deleted.length > 0 ? (
          <Banner
            tone="info"
            message={deleted.length > 1 ? t('log.deletedMany', { n: deleted.length }) : t('log.deleted', { count: deleted[0].count, when: dayAndTime(deleted[0].date) })}
            actions={[{ label: t(deleted.length > 1 ? 'log.undoAll' : 'home.undo'), variant: 'secondary', onPress: () => { void attempt(undo, 'home.undoFailed'); } }]}
          />
        ) : null}
        </View>
      ) : null}

      <AddEntryForm visible={showAddModal} day={selectedDate > today ? today : selectedDate} onClose={() => setShowAddModal(false)} onSaved={(count, date) => setSaved({ count, date })} />
      {editing ? <AddEntryForm visible day={localDayKey(new Date(editing.date))} entry={editing} onClose={() => setEditing(null)} onDelete={() => { setEditing(null); setSaved(null); void attempt(() => remove(editing), 'log.removeError'); }} onSaved={(count, date) => { dismiss(); setSaved({ count, date, edited: true }); }} /> : null}
    </View>
  );
}
