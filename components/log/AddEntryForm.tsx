import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useData } from '@/components/contexts/DataContext';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { KeyboardAvoider } from '@/components/ui/KeyboardAvoider';
import { Segmented } from '@/components/ui/Segmented';
import { Stepper } from '@/components/ui/Stepper';
import { notify } from '@/components/ui/dialogs';
import { fontSize, minTouch, radius, space } from '@/components/ui/tokens';
import type { SmokeEntry } from '@/lib/dataTypes';
import { parseTags, withTags, type TagKind } from '@/lib/entryNotes';
import { entryInstant, type PickedTime } from '@/lib/entryTime';
import { historyReports } from '@/lib/historyMetrics';
import { hasTime, localDayKey } from '@/lib/recordMetrics';

const EMPTY: Record<TagKind, string> = { emotion: '', context: '', place: '' };
const AGO = [30, 60, 120]; // minutes
const FIELDS = [['emotion', 'triggers.emotionPh'], ['context', 'triggers.contextPh'], ['place', 'triggers.placePh']] as const;

// `day` is the local day (YYYY-MM-DD) the log goes to; it is shown in the title and never a future day.
// With `entry` it changes that log instead; mount it anew for each one.
export function AddEntryForm({ visible, day, entry, onClose, onSaved, onDelete }: { visible: boolean; day: string; entry?: SmokeEntry; onClose: () => void; onSaved: (count: number, date: string) => void; onDelete?: () => void }) {
  const { colors } = useTheme();
  const { entries, addEntry, updateEntry } = useData();
  const { t, i18n } = useTranslation();
  const [count, setCount] = useState(entry?.count ?? 1);
  const [tags, setTags] = useState(() => parseTags(entry?.notes).reduce((all, { kind, value }) => ({ ...all, [kind]: value }), EMPTY));
  const [saving, setSaving] = useState(false);
  // null until the user changes it: today then saves the moment of the tap, and a changed log keeps its exact time.
  const [picked, setPicked] = useState<PickedTime | null>(null);
  useEffect(() => { if (visible) setPicked(null); }, [visible, day]);
  const now = new Date();
  // An old log can lack a time. The steppers then start at the current hour, but nothing is saved until one is changed.
  const untimed = !!entry && !picked && !hasTime(entry.date);
  const at = entry && !picked && !untimed ? new Date(entry.date) : entryInstant(day, now, picked);
  const isToday = day === localDayKey(now);
  const lastHour = isToday ? now.getHours() : 23;
  const noon = at.getHours() < 12 ? 0 : 12;
  const lastTen = isToday && at.getHours() === lastHour ? Math.floor(now.getMinutes() / 10) : 5;
  const ten = Math.floor(at.getMinutes() / 10);
  // The three most used of each kind, so the usual ones need no typing.
  const often = useMemo(() => historyReports(entries), [entries]);
  // State lags a render behind; the ref stops a second tap that lands before it.
  const lock = useRef(false);
  // The keyboard makes the form shorter; iOS then leaves the field being typed in behind the button.
  const scroll = useRef<ScrollView>(null);
  const tops = useRef<Partial<Record<TagKind, number>>>({});
  const typing = useRef<TagKind | null>(null);
  const showTyping = () => { if (typing.current) scroll.current?.scrollTo({ y: tops.current[typing.current] ?? 0, animated: true }); };

  const submit = async () => {
    if (lock.current) return;
    // Deleted meanwhile, on another device: trying again cannot help.
    if (entry && !entries.some(item => item.id === entry.id)) {
      onClose();
      notify(t('log.editGone'));
      return;
    }
    lock.current = true;
    setSaving(true);
    const date = entry && !picked ? entry.date : entryInstant(day, new Date(), picked).toISOString();
    const notes = withTags(entry?.notes, tags);
    const same = entry?.count === count && entry.date === date && (entry.notes || undefined) === notes;
    try {
      if (!same) await (entry ? updateEntry(entry.id, { count, date, notes }) : addEntry(count, notes, { date }));
      setCount(1);
      setTags(EMPTY);
      onClose();
      if (!same) onSaved(count, date);
    } catch {
      notify(t('common.error'), t(entry ? 'log.editError' : 'log.addError'));
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  const label = { color: colors.text, fontSize: fontSize.bodyLarge };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoider style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <Text accessibilityRole="header" aria-level={2} style={[styles.title, { color: colors.text }]}>
              {t(entry ? 'log.editFor' : 'log.addFor', { date: at.toLocaleDateString(i18n.language, { month: 'long', day: 'numeric', weekday: 'short' }) })}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} style={styles.close}>
              <X size={24} color={colors.text} />
            </Pressable>
          </View>
          {/* Taps on the button must work while the keyboard is open. */}
          <ScrollView ref={scroll} onLayout={showTyping} style={styles.scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
            <View style={styles.countRow}>
              <Text style={[label, styles.countLabel]}>{t('log.howMany')}</Text>
              <Stepper label={t('log.howMany')} value={count} min={1} max={99} onChange={setCount} />
            </View>
            {isToday && !entry ? (
              <View style={styles.chips}>
                <Chip label={t('log.now')} onPress={() => setPicked(null)} />
                {AGO.map(minutes => ({ minutes, then: new Date(now.getTime() - minutes * 60000) })).filter(({ then }) => localDayKey(then) === day).map(({ minutes, then }) => (
                  <Chip
                    key={minutes}
                    label={minutes < 60 ? t('log.minutesAgo', { count: minutes }) : t('log.hoursAgo', { count: minutes / 60 })}
                    onPress={() => setPicked({ hour: then.getHours(), minute: then.getMinutes() })}
                  />
                ))}
              </View>
            ) : null}
            {/* Before noon today there is no afternoon to pick yet. */}
            {lastHour < 12 ? null : (
              <Segmented
                value={noon ? 'pm' : 'am'}
                options={[{ value: 'am', label: t('log.am') }, { value: 'pm', label: t('log.pm') }]}
                onChange={half => setPicked({ hour: (at.getHours() % 12) + (half === 'pm' ? 12 : 0), minute: at.getMinutes() })}
                accessibilityLabel={t('log.ampm')}
              />
            )}
            <View style={styles.countRow}>
              <Text style={[label, styles.countLabel]}>{t('log.hour')}</Text>
              <Stepper
                label={t('log.hour')}
                value={at.getHours()}
                min={0}
                max={lastHour} // runs on past noon, so 11 in the morning to 12:20 is a few taps
                valueText={`${t(noon ? 'log.pm' : 'log.am')} ${at.getHours() % 12 || 12}`}
                onChange={hour => setPicked({ hour, minute: at.getMinutes() })}
              />
            </View>
            <View style={styles.countRow}>
              <Text style={[label, styles.countLabel]}>{t('log.minute')}</Text>
              <Stepper label={t('log.minute')} value={ten} min={0} max={lastTen} valueText={String(at.getMinutes())} onChange={n => setPicked({ hour: at.getHours(), minute: n < ten && at.getMinutes() % 10 ? ten * 10 : n * 10 })} />
            </View>
            <Text style={[label, { fontWeight: '600' }]}>
              {untimed ? t('log.savedWithoutTime') : t('log.savedAt', { time: at.toLocaleTimeString(i18n.language, { hour: 'numeric', minute: '2-digit' }) })}
            </Text>
            {FIELDS.map(([kind, placeholder]) => (
              <View key={kind} style={styles.field} onLayout={e => { tops.current[kind] = e.nativeEvent.layout.y; }}>
                <Text style={label}>{t(`triggers.${kind}`)}</Text>
                <TextInput
                  accessibilityLabel={t(`triggers.${kind}`)}
                  style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.control, color: colors.text }]}
                  value={tags[kind]}
                  onFocus={() => { typing.current = kind; showTyping(); }}
                  onBlur={() => { typing.current = null; }}
                  onChangeText={value => setTags(prev => ({ ...prev, [kind]: value }))}
                  placeholder={t(placeholder)}
                  placeholderTextColor={colors.placeholder}
                />
                {often[kind].length ? (
                  <View style={styles.chips}>
                    {often[kind].map(([value]) => (
                      <Chip key={value} label={value} selected={tags[kind] === value} onPress={() => setTags(prev => ({ ...prev, [kind]: prev[kind] === value ? '' : value }))} />
                    ))}
                  </View>
                ) : null}
              </View>
            ))}
          </ScrollView>
          <View style={styles.footer}>
            {entry && onDelete ? <Button label={t('log.delete')} accessibilityLabel={t('log.deleteEntry', { count: entry.count })} variant="danger" disabled={saving} onPress={onDelete} /> : null}
            <View style={styles.save}><Button label={t('log.logEntry')} loading={saving} onPress={() => { void submit(); }} /></View>
          </View>
        </View>
      </KeyboardAvoider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)', padding: space.lg },
  sheet: { borderRadius: radius.lg, maxHeight: '90%' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingTop: space.lg, paddingLeft: space.xl, paddingRight: space.md },
  title: { flex: 1, fontSize: fontSize.title, fontWeight: '600' },
  close: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  form: { paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xl, gap: space.lg },
  scroll: { flexGrow: 0, flexShrink: 1 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.lg },
  save: { flexGrow: 1 },
  countRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  countLabel: { flexShrink: 1 },
  field: { gap: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  input: { minHeight: minTouch, borderRadius: radius.sm, borderWidth: 1, padding: space.md, fontSize: fontSize.bodyLarge },
});
