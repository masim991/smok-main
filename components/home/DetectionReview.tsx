import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useDetection } from '@/contexts/DetectionContext';
import { localDayKey } from '@/lib/recordMetrics';
import type { DetectionCandidate } from '@/lib/detectionCandidates';
import { Banner } from '@/components/ui/Banner';
import { fontSize, space } from '@/components/ui/tokens';

// One candidate at a time, oldest first, so Home keeps its cards on the first screen.
export function DetectionReview({ onAccept }: { onAccept: (entryId: string, count: number) => void }) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const { candidates, accept, dismiss } = useDetection();
  // Guards double taps: a tap that lands before the next render must not start a second write.
  const [busyId, setBusyId] = useState<string | null>(null);
  const candidate = [...candidates].sort((a, b) => a.detectedAt.localeCompare(b.detectedAt))[0];
  if (!candidate) return null;

  const run = async (action: (id: string) => Promise<void>) => {
    if (busyId) return;
    setBusyId(candidate.id);
    try { await action(candidate.id); } catch (e) { console.warn('Detection review failed', e); } finally { setBusyId(null); }
  };

  return (
    <View style={styles.box}>
      <Banner
        tone="info"
        message={message(candidate, t, i18n.language)}
        actions={[
          { label: candidate.count === 1 ? t('home.detect.yes') : t('home.detect.log', { count: candidate.count }), icon: <Check size={18} color={colors.onPrimary} />, loading: busyId === candidate.id, disabled: !!busyId, onPress: () => { if (!busyId) onAccept(candidate.id, candidate.count); void run(accept); } },
          { label: t('home.detect.skip'), variant: 'secondary', icon: <X size={18} color={colors.text} />, disabled: !!busyId, onPress: () => { void run(dismiss); } },
        ]}
      />
      {candidates.length > 1 ? <Text style={[styles.more, { color: colors.textSecondary }]}>{t('home.detect.more', { count: candidates.length - 1 })}</Text> : null}
    </View>
  );
}

function message(c: DetectionCandidate, t: (key: string, opts?: Record<string, unknown>) => string, language: string): string {
  if (c.source === 'legacy') return t('home.detect.legacy');
  const at = new Date(c.detectedAt);
  const hm = at.toLocaleTimeString(language, { hour: 'numeric', minute: '2-digit' });
  const time = localDayKey(at) === localDayKey(new Date()) ? hm : t('home.detect.yesterday', { time: hm });
  return t(c.source === 'zone' ? 'home.detect.zone' : 'home.detect.stay', { time });
}

const styles = StyleSheet.create({
  box: { gap: space.xs },
  more: { fontSize: fontSize.caption, paddingHorizontal: space.xs },
});
