import React, { useState } from 'react'
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/contexts/ThemeContext'
import SmokingZonesMap from '@/components/map/SmokingZonesMap'
import { StaySettingsCard } from '@/components/place/StaySettingsCard'
import { Banner } from '@/components/ui/Banner'
import { fontSize, minTouch, radius, space } from '@/components/ui/tokens'

type Segment = 'zones' | 'stay'

export default function Place() {
  const { colors } = useTheme()
  const { t } = useTranslation()
  const [segment, setSegment] = useState<Segment>('zones')
  const segments: { key: Segment; label: string }[] = [
    { key: 'zones', label: t('place.segmentZones') },
    { key: 'stay', label: t('place.segmentStay') },
  ]
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.surface }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{t('tabs.map')}</Text>
        <View accessibilityRole="tablist" style={[styles.segments, { borderColor: colors.border }]}>
          {segments.map(s => {
            const selected = s.key === segment
            return (
              <Pressable
                key={s.key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                aria-selected={selected}
                onPress={() => setSegment(s.key)}
                style={(state) => [
                  styles.segment,
                  { backgroundColor: selected ? colors.primary : 'transparent' },
                  (state as { focused?: boolean }).focused && { outlineColor: colors.focusRing, outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 },
                ]}
              >
                <Text style={[styles.segmentText, { color: selected ? colors.onPrimary : colors.text, fontWeight: selected ? '700' : '500' }]}>{s.label}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>
      {/* Only one segment is mounted, so the zones map and the stay map never watch location together. */}
      {segment === 'zones' ? (
        <SmokingZonesMap />
      ) : (
        <ScrollView contentContainerStyle={styles.stay}>
          {Platform.OS === 'web' ? <Banner tone="info" message={t('place.stayWebOnly')} /> : <StaySettingsCard />}
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingTop: 60, paddingHorizontal: space.xl, paddingBottom: space.md, gap: space.md },
  title: { fontSize: fontSize.display, fontWeight: '700' },
  segments: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.sm, padding: 2, gap: 2 },
  segment: { flex: 1, minHeight: minTouch, borderRadius: radius.sm - 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
  segmentText: { fontSize: fontSize.body, textAlign: 'center' },
  stay: { padding: space.lg, paddingBottom: space.xxl },
})
