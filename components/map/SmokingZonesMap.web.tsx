import 'leaflet/dist/leaflet.css'
import React, { useRef, useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native'
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, useMapEvents } from 'react-leaflet'
import { divIcon, type Map as LeafletMap } from 'leaflet'
import * as Location from 'expo-location'
import { useTheme } from '@/contexts/ThemeContext'
import { useAuth } from '@/contexts/AuthContext'
import { useTranslation } from 'react-i18next'
import type { SmokingZone } from '@/lib/supabase'
import { fetchZonesInBounds } from '@/lib/zoneQueries'
import { zoneLines, zoneNames } from '@/lib/zoneText'
import { ZONE_MARKER, ZONE_MARKER_SVGS } from './zoneMarker'
import { DARK_TILE_CSS, OSM_ATTRIBUTION, OSM_TILE_URL } from './leafletConfig'

const zoneIcon = (html: string) => divIcon({
  html,
  className: '', // drops Leaflet's white square
  iconSize: [ZONE_MARKER.width, ZONE_MARKER.height],
  iconAnchor: [ZONE_MARKER.width / 2, ZONE_MARKER.height],
  popupAnchor: [0, -ZONE_MARKER.height],
})
const ZONE_ICONS = { open: zoneIcon(ZONE_MARKER_SVGS.open), booth: zoneIcon(ZONE_MARKER_SVGS.booth), unknown: zoneIcon(ZONE_MARKER_SVGS.unknown) }

// Web is read-only: zone writes, auto-recording, alerts and realtime stay in the native app.
function ZoneLoader({ onBounds }: { onBounds: (map: LeafletMap) => void }) {
  const map = useMapEvents({ moveend: () => onBounds(map) })
  React.useEffect(() => { onBounds(map) }, [map]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export default function SmokingZonesMapWeb() {
  const { colors, theme } = useTheme()
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const mapRef = useRef<LeafletMap | null>(null)
  const requestId = useRef(0)
  const [zones, setZones] = useState<SmokingZone[] | null>(null)
  const [error, setError] = useState(false)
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
      setError(false)
    } catch (e) {
      if (id !== requestId.current) return
      console.warn('[zones] load failed', e)
      setError(true)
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
    ? t('map.loadFailed')
    : zones === null ? t('map.loading') : zones.length === 0 ? t('map.noZones') : null

  return <View style={[styles.container, { backgroundColor: colors.background }]}>
    <Text style={{ color: colors.textSecondary, marginBottom: 8 }}>{t('map.webReadOnly')}</Text>
    <View style={[styles.mapBox, { borderColor: colors.border }]}>
      {theme === 'dark' && <style>{DARK_TILE_CSS}</style>}
      <MapContainer ref={mapRef} center={[37.5665, 126.978]} zoom={15} style={{ flex: 1 }}>
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
        {user && <ZoneLoader onBounds={loadZones} />}
        {zones?.map(z => (
          <Marker key={z.id} position={[z.latitude, z.longitude]} icon={ZONE_ICONS[z.kind]} title={zoneNames(z, i18n.language)[0]} alt={zoneNames(z, i18n.language)[0]}>
            <Popup maxWidth={220}>{zoneNames(z, i18n.language).map((name, i) => <div key={name}>{i ? name : <b>{name}</b>}</div>)}{zoneLines(z, t).map(line => <div key={line}>{line}</div>)}</Popup>
          </Marker>
        ))}
        {myLocation && <CircleMarker center={myLocation} radius={9} pane="tooltipPane" interactive={false} pathOptions={{ color: '#FFFFFF', weight: 3, fillColor: '#2563EB', fillOpacity: 1 }} />}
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
  mapBox: { flex: 1, borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  button: { marginTop: 12, minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontWeight: '700' },
})
