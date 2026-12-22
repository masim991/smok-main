import React, { useState } from 'react'
import { Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import { useTheme } from '@/contexts/ThemeContext'
import SmokingZonesMap from '@/components/map/SmokingZonesMap'
import { StaySettingsCard } from '@/components/place/StaySettingsCard'
import { Banner } from '@/components/ui/Banner'
import { ScreenHeader } from '@/components/ui/ScreenHeader'
import { Segmented } from '@/components/ui/Segmented'
import { space } from '@/components/ui/tokens'

type Segment = 'zones' | 'stay'

export default function Place() {
  const { colors } = useTheme()
  const { t } = useTranslation()
  const [segment, setSegment] = useState<Segment>('zones')
  const segments: { value: Segment; label: string }[] = [
    { value: 'zones', label: t('place.segmentZones') },
    { value: 'stay', label: t('place.segmentStay') },
  ]
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t('tabs.map')}>
        <Segmented value={segment} options={segments} onChange={setSegment} accessibilityLabel={t('tabs.map')} />
      </ScreenHeader>
      {/* Only one segment is mounted, so the zones map and the stay map never watch location together. */}
      {segment === 'zones' ? (
        <SmokingZonesMap />
      ) : (
        <ScrollView contentContainerStyle={styles.stay} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
          {Platform.OS === 'web' ? <Banner tone="info" message={t('place.stayWebOnly')} /> : <StaySettingsCard />}
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  stay: { padding: space.lg, paddingBottom: space.xxl },
})
