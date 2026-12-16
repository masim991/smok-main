import 'leaflet/dist/leaflet.css'
import React, { useRef, useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { MapContainer, TileLayer, CircleMarker, Popup, useMapEvents } from 'react-leaflet'
import type { Map as LeafletMap } from 'leaflet'
import * as Location from 'expo-location'
import { useTheme } from '@/contexts/ThemeContext'
import { useAuth } from '@/contexts/AuthContext'
import { useTranslation } from 'react-i18next'
import type { SmokingZone } from '@/lib/supabase'
import { fetchZonesInBounds } from '@/lib/zoneQueries'
import { OSM_ATTRIBUTION, OSM_TILE_URL } from './leafletConfig'

// Web is read-only: zone writes, auto-recording, alerts and realtime stay in the native app.
function ZoneLoader({ onBounds }: { onBounds: (map: LeafletMap) => void }) {
  const map = useMapEvents({ moveend: () => onBounds(map) })
  React.useEffect(() => { onBounds(map) }, [map]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export default function SmokingZonesMapWeb() {
  const { colors } = useTheme()
  const { t } = useTranslation()
  const { user } = useAuth()
  const mapRef = useRef<LeafletMap | null>(null)
  const requestId = useRef(0)
  const [zones, setZones] = useState<SmokingZone[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [myLocation, setMyLocation] = useState<[number, number] | null>(null)
  const [locationError, setLocationError] = useState(false)

  const loadZones = async (map: LeafletMap) => {
    if (!user) return // zones are readable only when signed in (RLS: authenticated)
    const id = ++requestId.current
    const b = map.getBounds()
    try {
      const data = await fetchZonesInBounds({ latMin: b.getSouth(), latMax: b.getNorth(), lonMin: b.getWest(), lonMax: b.getEast() })
      if (id !== requestId.current) return
      setZones(data)
      setError(null)
    } catch (e) {
      if (id !== requestId.current) return
      // Supabase errors are plain objects, not Error instances.
      setError((e as { message?: string })?.message ?? String(e))
    }
  }

  // Only asks for location when the user presses the button.
  const centerOnMe = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') throw new Error('denied')
      const pos = await Location.getCurrentPositionAsync({})
      const here: [number, number] = [pos.coords.latitude, pos.coords.longitude]
      setMyLocation(here)
      setLocationError(false)
      mapRef.current?.flyTo(here, 16)
    } catch {
      setLocationError(true)
    }
  }

  const status = !user ? t('map.signInToView') : error
    ? `${t('common.error')}: ${error}`
    : zones === null ? t('map.loading') : zones.length === 0 ? t('map.noZones') : null

  return <View style={[styles.container, { backgroundColor: colors.background }]}>
    <Text style={[styles.title, { color: colors.text }]}>{t('map.title')}</Text>
    <Text style={{ color: colors.textSecondary, marginBottom: 8 }}>{t('map.webReadOnly')}</Text>
    <View style={[styles.mapBox, { borderColor: colors.border }]}>
      <MapContainer ref={mapRef} center={[37.5665, 126.978]} zoom={15} style={{ flex: 1 }}>
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
        {user && <ZoneLoader onBounds={loadZones} />}
        {zones?.map(z => (
          <CircleMarker key={z.id} center={[z.latitude, z.longitude]} radius={9} pathOptions={{ color: '#DC2626', fillOpacity: 0.8 }}>
            <Popup><b>{z.title}</b>{z.description ? <><br />{z.description}</> : null}</Popup>
          </CircleMarker>
        ))}
        {myLocation && <CircleMarker center={myLocation} radius={7} pathOptions={{ color: colors.primary, fillOpacity: 1 }} />}
      </MapContainer>
    </View>
    {status && <Text style={{ color: error ? colors.error : colors.textSecondary, marginTop: 8 }}>{status}</Text>}
    {locationError && <Text style={{ color: colors.error, marginTop: 8 }}>{t('map.locationUnavailable')}</Text>}
    <TouchableOpacity
      onPress={centerOnMe}
      accessibilityRole="button"
      style={[styles.button, { backgroundColor: colors.primary }]}
    >
      <Text style={[styles.buttonText, { color: colors.onPrimary }]}>{t('map.useMyLocation')}</Text>
    </TouchableOpacity>
  </View>
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 8 },
  mapBox: { flex: 1, borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  button: { marginTop: 12, minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontWeight: '700' },
})
