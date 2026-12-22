import 'leaflet/dist/leaflet.css'
import React, { forwardRef, useImperativeHandle, useRef } from 'react'
import { View, Text } from 'react-native'
import { MapContainer, TileLayer, Circle, CircleMarker, useMapEvents } from 'react-leaflet'
import type { Map as LeafletMap } from 'leaflet'
import { useTheme } from '@/contexts/ThemeContext'
import type { StayMapHandle, StayMapProps } from './StayMap.types'
import { DARK_TILE_CSS, OSM_ATTRIBUTION, OSM_TILE_URL, zoomForDelta } from './map/leafletConfig'

function ClickToSelect({ onSelect }: { onSelect: StayMapProps['onSelect'] }) {
  useMapEvents({ click: (e) => onSelect(e.latlng.lat, e.latlng.lng) })
  return null
}

const StayMap = forwardRef<StayMapHandle, StayMapProps>(function StayMap(props, ref) {
  const { theme } = useTheme()
  const mapRef = useRef<LeafletMap | null>(null)
  useImperativeHandle(ref, () => ({
    animateToRegion: (r, duration) =>
      mapRef.current?.flyTo([r.latitude, r.longitude], zoomForDelta(r.longitudeDelta), { duration: duration / 1000 }),
  }), [])
  const hasTarget = props.latitude != null && props.longitude != null
  return (
    <View style={{ flex: 1 }}>
      {theme === 'dark' && <style>{DARK_TILE_CSS}</style>}
      <MapContainer
        ref={mapRef}
        center={[props.latitude ?? 37.5665, props.longitude ?? 126.978]}
        zoom={zoomForDelta(0.01)}
        style={{ flex: 1, minHeight: 200 }}
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
        <ClickToSelect onSelect={props.onSelect} />
        {hasTarget && <>
          <Circle
            center={[props.latitude!, props.longitude!]}
            radius={props.radius}
            pathOptions={{ color: props.color, fillColor: 'rgb(0,122,255)', fillOpacity: 0.1 }}
          />
          <CircleMarker center={[props.latitude!, props.longitude!]} radius={6} pathOptions={{ color: props.color, fillOpacity: 1 }} />
        </>}
      </MapContainer>
      {/* Light overlay like Leaflet's own controls, so it reads on both themes and is not clipped by the fixed map height. */}
      <Text style={{ position: 'absolute', top: 8, left: 48, right: 8, zIndex: 1000, pointerEvents: 'none', fontSize: 12, color: '#333', backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 4, padding: 6 }}>
        {props.webMessage}
      </Text>
    </View>
  )
})

export default StayMap
