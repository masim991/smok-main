import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { Stepper } from '@/components/ui/Stepper';
import { notify } from '@/components/ui/dialogs';
import { fontSize, minTouch, radius, space } from '@/components/ui/tokens';
import { formatTags, type TagKind } from '@/lib/entryNotes';
import { entryInstant, type PickedTime } from '@/lib/entryTime';
import { localDayKey } from '@/lib/recordMetrics';
import { supabase } from '@/lib/supabase';

const EMPTY: Record<TagKind, string> = { emotion: '', context: '', place: '' };
const FIELDS = [['emotion', 'triggers.emotionPh'], ['context', 'triggers.contextPh'], ['place', 'triggers.placePh']] as const;

// `day` is the local day (YYYY-MM-DD) the log goes to; it is shown in the title and never a future day.
export function AddEntryForm({ visible, day, onClose }: { visible: boolean; day: string; onClose: () => void }) {
  const { colors } = useTheme();
  const { addEntry } = useData();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [count, setCount] = useState(1);
  const [tags, setTags] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  // null until the user changes it: today then saves the moment of the tap.
  const [picked, setPicked] = useState<PickedTime | null>(null);
  useEffect(() => { if (visible) setPicked(null); }, [visible, day]);
  const now = new Date();
  const at = entryInstant(day, now, picked);
  const isToday = day === localDayKey(now);
  const lastHour = isToday ? now.getHours() : 23;
  const noon = at.getHours() < 12 ? 0 : 12;
  const lastTen = isToday && at.getHours() === lastHour ? Math.floor(now.getMinutes() / 10) : 5;
  const ten = Math.floor(at.getMinutes() / 10);
  // State lags a render behind; the ref stops a second tap that lands before it.
  const lock = useRef(false);

  const submit = async () => {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    const date = entryInstant(day, new Date(), picked).toISOString();
    try {
      await addEntry(count, formatTags(tags), { date });

      // The entry is already saved; the triggers row is a best-effort copy.
      if (user && Object.values(tags).some(Boolean)) {
        const { error } = await supabase.from('triggers').insert({
          user_id: user.id,
          date,
          emotion: tags.emotion || null,
          context: tags.context || null,
          place: tags.place || null,
        }).then(result => result, (error: Error) => ({ error }));
        if (error) notify(t('common.error'), `${t('sync.triggerFailed')} ${error.message}`);
      }

      setCount(1);
      setTags(EMPTY);
      onClose();
    } catch {
      notify(t('common.error'), t('log.addError'));
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  const label = { color: colors.text, fontSize: fontSize.bodyLarge };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.header}>
            <Text accessibilityRole="header" aria-level={2} style={[styles.title, { color: colors.text }]}>
              {t('log.addFor', { date: at.toLocaleDateString(i18n.language, { month: 'long', day: 'numeric', weekday: 'short' }) })}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} style={styles.close}>
              <X size={24} color={colors.text} />
            </Pressable>
          </View>
          {/* Taps on the button must work while the keyboard is open. */}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.form}>
            <View style={styles.countRow}>
              <Text style={[label, styles.countLabel]}>{t('log.howMany')}</Text>
              <Stepper label={t('log.howMany')} value={count} min={1} max={99} onChange={setCount} />
            </View>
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
                value={at.getHours() - noon}
                min={0}
                max={Math.min(11, lastHour - noon)}
                valueText={String(at.getHours() % 12 || 12)}
                onChange={hour => setPicked({ hour: hour + noon, minute: at.getMinutes() })}
              />
            </View>
            <View style={styles.countRow}>
              <Text style={[label, styles.countLabel]}>{t('log.minute')}</Text>
              <Stepper label={t('log.minute')} value={ten} min={0} max={lastTen} valueText={String(at.getMinutes())} onChange={n => setPicked({ hour: at.getHours(), minute: n * 10 })} />
            </View>
            <Text style={[label, { fontWeight: '600' }]}>
              {t('log.savedAt', { time: at.toLocaleTimeString(i18n.language, { hour: 'numeric', minute: '2-digit' }) })}
            </Text>
            {FIELDS.map(([kind, placeholder]) => (
              <View key={kind} style={styles.field}>
                <Text style={label}>{t(`triggers.${kind}`)}</Text>
                <TextInput
                  accessibilityLabel={t(`triggers.${kind}`)}
                  style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
                  value={tags[kind]}
                  onChangeText={value => setTags(prev => ({ ...prev, [kind]: value }))}
                  placeholder={t(placeholder)}
                  placeholderTextColor={colors.textSecondary}
                />
              </View>
            ))}
            <Button label={t('log.logEntry')} loading={saving} onPress={() => { void submit(); }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
  countRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  countLabel: { flexShrink: 1 },
  field: { gap: space.sm },
  input: { minHeight: minTouch, borderRadius: radius.sm, borderWidth: 1, padding: space.md, fontSize: fontSize.bodyLarge },
});
