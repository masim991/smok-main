import React, { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { errorMessage } from '@/lib/errorMessage';
import type { SmokingZone } from '@/lib/supabase';
import { REPORT_REASONS, reportZone, type ReportReason } from '@/lib/zoneReports';
import { zoneNames } from '@/lib/zoneText';
import { Button } from '@/components/ui/Button';
import { notify } from '@/components/ui/dialogs';
import { KeyboardAvoider } from '@/components/ui/KeyboardAvoider';
import { TextField } from '@/components/ui/TextField';
import { bodyLine, fontSize, minTouch, radius, space } from '@/components/ui/tokens';

/** Tells the administrator what is wrong with a smoking area. Mounted only while open, so it always starts empty. */
export function ZoneReportForm({ zone, onClose }: { zone: Pick<SmokingZone, 'id' | 'title' | 'title_en'>; onClose: () => void }) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const busy = useRef(false);

  const send = async () => {
    if (!reason || busy.current) return;
    busy.current = true;
    setSending(true);
    try {
      const result = await reportZone(zone.id, reason, note);
      onClose();
      notify(t(result === 'sent' ? 'map.report.sent' : 'map.report.already'));
    } catch (error) {
      notify(t('map.report.failed'), errorMessage(error)); // the form stays open, so nothing typed is lost
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  // Not while sending: a failure must find the form still open.
  const close = () => { if (!busy.current) onClose(); };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoider style={styles.backdrop}>
        <View style={[styles.box, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{t('map.report.title')}</Text>
            <Text style={[styles.text, { color: colors.textSecondary }]}>{zoneNames(zone, i18n.language).join('\n')}</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel={t('map.report.title')} style={styles.reasons}>
              {REPORT_REASONS.map(value => {
                const checked = value === reason;
                return (
                  <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked }} aria-checked={checked} onPress={() => setReason(value)} style={styles.reason}>
                    <View style={[styles.outer, { borderColor: checked ? colors.primary : colors.textSecondary }]}>
                      {checked ? <View style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
                    </View>
                    <Text style={[styles.reasonText, { color: colors.text, fontWeight: checked ? '700' : '400' }]}>{t(`map.report.${value}`)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextField label={t('map.report.note')} value={note} onChangeText={setNote} maxLength={300} multiline />
            <Text style={[styles.text, { color: colors.textSecondary }]}>{t('map.report.about')}</Text>
          </ScrollView>
          <View style={styles.actions}>
            <Button variant="secondary" label={t('common.cancel')} onPress={close} disabled={sending} />
            <Button label={t('map.report.send')} onPress={() => { void send(); }} disabled={!reason} loading={sending} />
          </View>
        </View>
      </KeyboardAvoider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  box: { width: '86%', maxHeight: '86%', borderRadius: radius.md, borderWidth: 1, padding: space.lg, gap: space.md },
  scroll: { flexGrow: 0, flexShrink: 1 },
  title: { fontSize: fontSize.title, fontWeight: '700' },
  text: { fontSize: fontSize.body, lineHeight: bodyLine },
  reasons: { marginVertical: space.sm },
  reason: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: space.md },
  reasonText: { flex: 1, fontSize: fontSize.bodyLarge },
  outer: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space.sm },
});
