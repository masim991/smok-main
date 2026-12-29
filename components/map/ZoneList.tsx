import React from 'react';
import { Image, Modal, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { fontSize } from '@/components/ui/tokens';
import { useTheme } from '@/contexts/ThemeContext';
import { haversineDistance } from '@/lib/location';
import type { SmokingZone } from '@/lib/supabase';
import { distanceText, zoneLines, zoneNames } from '@/lib/zoneText';
import type { Point } from './AppMap.types';
import { modalStyles } from './modalStyles';
import { ZONE_PINS } from './zonePins';

type Props = {
  zones: SmokingZone[];
  loadError: string | null;
  myLocation: Point | null;
  onClose: () => void;
  onShow: (zone: SmokingZone) => void;
};

/** The smoking areas on the map as a list. */
export function ZoneList({ zones, loadError, myLocation, onClose, onShow }: Props) {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  // Nearest first once the position is known.
  const listed = zones.map(zone => ({ zone, away: myLocation ? haversineDistance(myLocation, zone) : null })).sort((a, b) => (a.away ?? 0) - (b.away ?? 0));
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={modalStyles.modalBackdrop}>
        <View style={[modalStyles.modalContent, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: '70%' }]}>
          <Text style={[modalStyles.title, { color: colors.text }]}>{t('map.zonesList')}</Text>
          <ScrollView style={{ marginTop: 12 }}>
            {zones.length === 0 ? (
              <Text style={{ color: colors.textSecondary, fontSize: fontSize.body }}>{loadError ?? t('map.noZones')}</Text>
            ) : (
              listed.map(({ zone: z, away }) => {
                return (
                  <View key={z.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}>
                    {zoneNames(z, i18n.language).map((name, n) => (
                      <Text key={name} style={n ? { color: colors.textSecondary, fontSize: fontSize.body } : { color: colors.text, fontSize: fontSize.bodyLarge, fontWeight: '600' }}>{name}</Text>
                    ))}
                    {away == null ? null : <Text style={{ color: colors.text, fontSize: fontSize.body }}>{t('map.away', { distance: distanceText(away) })}</Text>}
                    {zoneLines(z, t).map((line, i) => (
                      <View key={line} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {i === 0 ? <Image source={ZONE_PINS[z.kind]} style={{ width: 18, height: 22 }} accessible={false} /> : null}
                        <Text style={{ color: colors.textSecondary, fontSize: fontSize.body, flex: 1 }}>{line}</Text>
                      </View>
                    ))}
                    <View style={{ flexDirection: 'row', marginTop: 8 }}>
                      <TouchableOpacity
                        style={[modalStyles.modalBtn, { borderColor: colors.control }]}
                        onPress={() => onShow(z)}
                      >
                        <Text style={{ color: colors.text, fontSize: fontSize.body }}>{t('map.centerHere')}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
            <TouchableOpacity onPress={onClose} style={[modalStyles.modalBtn, { borderColor: colors.control }]}>
              <Text style={{ color: colors.text, fontSize: fontSize.body }}>{t('common.close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
