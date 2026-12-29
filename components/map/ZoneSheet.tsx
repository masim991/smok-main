import React, { useEffect, useRef } from 'react';
import { AccessibilityInfo, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Navigation, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import type { SmokingZone } from '@/lib/supabase';
import { directionsUrl, distanceText, zoneLines, zoneNames } from '@/lib/zoneText';
import { useBackToClose } from '@/components/useBackToClose';
import { Button } from '@/components/ui/Button';
import { notify } from '@/components/ui/dialogs';
import { bodyLine, fontSize, minTouch, radius, space } from '@/components/ui/tokens';
import { ZONE_PINS } from './zonePins';

/** Everything known about one smoking area. Not a modal: the map above it stays usable. */
export function ZoneSheet({ zone, away, onClose, onReport }: { zone: SmokingZone; away: number | null; onClose: () => void; onReport?: () => void }) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const { height } = useWindowDimensions();
  const title = useRef<Text | null>(null);
  useEffect(() => {
    if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  }, [zone.id]);
  useBackToClose(onClose);

  const [name, korean] = zoneNames(zone, i18n.language);
  const [kind, ...lines] = zoneLines(zone, t);
  const text = { color: colors.text, fontSize: fontSize.body, lineHeight: bodyLine };
  return (
    <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: height * 0.5 }]}>
      <View style={styles.top}>
        <Text ref={title} accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} style={styles.close}>
          <X size={24} color={colors.text} />
        </Pressable>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body}>
        {korean ? <Text style={[text, { color: colors.textSecondary }]}>{korean}</Text> : null}
        {away === null ? null : <Text style={text}>{t('map.away', { distance: distanceText(away) })}</Text>}
        <View style={styles.kind}>
          <Image source={ZONE_PINS[zone.kind]} style={styles.pin} accessible={false} />
          <Text style={[text, styles.kindText]}>{kind}</Text>
        </View>
        {lines.map(line => <Text key={line} style={[text, { color: colors.textSecondary }]}>{line}</Text>)}
        {onReport ? (
          <Pressable accessibilityRole="button" onPress={onReport} style={styles.report}>
            <Text style={{ color: colors.primary, fontSize: fontSize.body, fontWeight: '600' }}>{t('map.report.open')}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      <Button
        label={t('map.directions')}
        icon={<Navigation size={18} color={colors.onPrimary} />}
        onPress={() => { Linking.openURL(directionsUrl(zone, Platform.OS)).catch(() => notify(t('map.noMapApp'))); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, padding: space.lg, paddingTop: space.sm, gap: space.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  title: { flex: 1, fontSize: fontSize.heading, fontWeight: '700' },
  close: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center', marginRight: -space.sm },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { gap: space.xs, paddingBottom: space.xs },
  kind: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  kindText: { flex: 1 },
  report: { alignSelf: 'flex-start', minHeight: minTouch, justifyContent: 'center' },
  pin: { width: 18, height: 22 },
});
