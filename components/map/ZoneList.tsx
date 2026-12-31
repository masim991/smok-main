import React from 'react';
import { FlatList, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bodyLine, fontSize, minTouch, radius, space } from '@/components/ui/tokens';
import { useTheme } from '@/contexts/ThemeContext';
import { haversineDistance } from '@/lib/location';
import type { SmokingZone } from '@/lib/supabase';
import { distanceText, zoneLines, zoneNames } from '@/lib/zoneText';
import type { Point } from './AppMap.types';
import { ZONE_PINS } from './zonePins';

type Props = {
  zones: SmokingZone[];
  loadError: string | null;
  myLocation: Point | null;
  onClose: () => void;
  onShow: (zone: SmokingZone) => void;
};

/** The smoking areas on the map as a list. A row opens its area on the map. */
export function ZoneList({ zones, loadError, myLocation, onClose, onShow }: Props) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  // Nearest first once the position is known.
  const listed = zones.map(zone => ({ zone, away: myLocation ? haversineDistance(myLocation, zone) : null })).sort((a, b) => (a.away ?? 0) - (b.away ?? 0));
  const small = { color: colors.textSecondary, fontSize: fontSize.body, lineHeight: bodyLine };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom }]}>
          <View style={styles.top}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{t('map.zonesList')}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} style={styles.close}>
              <X size={24} color={colors.text} />
            </Pressable>
          </View>
          <FlatList
            data={listed}
            keyExtractor={({ zone }) => zone.id}
            contentContainerStyle={styles.list}
            ListHeaderComponent={myLocation && zones.length ? <Text style={small}>{t('map.listOrder')}</Text> : null}
            ListEmptyComponent={<Text style={small}>{loadError ?? t('map.noZones')}</Text>}
            renderItem={({ item: { zone, away } }) => {
              const [name, korean] = zoneNames(zone, i18n.language);
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={t('map.centerHere')}
                  onPress={() => onShow(zone)}
                  style={({ pressed }) => [styles.row, { borderColor: colors.border }, pressed && styles.pressed]}
                >
                  <Image source={ZONE_PINS[zone.kind]} style={styles.pin} accessible={false} />
                  <View style={styles.words}>
                    <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
                    {korean ? <Text style={small}>{korean}</Text> : null}
                    {zoneLines(zone, t).map(line => <Text key={line} style={small}>{line}</Text>)}
                  </View>
                  {away === null ? null : <Text style={[styles.away, { color: colors.text }]}>{distanceText(away)}</Text>}
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { maxHeight: '80%', borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.lg, paddingRight: space.sm, paddingTop: space.sm },
  title: { flex: 1, fontSize: fontSize.title, fontWeight: '700' },
  close: { width: minTouch, height: minTouch, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: space.lg, paddingBottom: space.lg },
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderBottomWidth: 1 },
  pressed: { opacity: 0.6 },
  pin: { width: 18, height: 22 },
  words: { flex: 1 },
  name: { fontSize: fontSize.bodyLarge, fontWeight: '600', lineHeight: bodyLine },
  away: { fontSize: fontSize.bodyLarge, fontWeight: '600', lineHeight: bodyLine, fontVariant: ['tabular-nums'] },
});
