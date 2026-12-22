import React, { forwardRef, useImperativeHandle, useRef } from 'react'
import MapView, { Marker, Circle, type MapPressEvent } from 'react-native-maps'
import { useTheme } from '@/contexts/ThemeContext'
import { useTranslation } from 'react-i18next'
import { Text } from 'react-native'
import { DARK_MAP_STYLE } from './map/darkMapStyle'
import { mapAvailable } from './map/mapAvailable'
import type { StayMapHandle, StayMapProps } from './StayMap.types'

const StayMap = forwardRef<StayMapHandle, StayMapProps>(function StayMap(props, ref) {
  const { colors, theme } = useTheme()
  const { t } = useTranslation()
  const mapRef = useRef<MapView | null>(null)
  useImperativeHandle(ref, () => ({
    animateToRegion: (region, duration) => mapRef.current?.animateToRegion(region, duration),
  }), [])
  if (!mapAvailable) return <Text style={{ color: colors.text, fontSize: 16, padding: 16 }}>{t('map.unavailable')}</Text>
  return (
    <MapView
      userInterfaceStyle={theme}
      customMapStyle={theme === 'dark' ? DARK_MAP_STYLE : []}
      style={{ flex: 1 }}
      ref={mapRef}
      initialRegion={{
        latitude: props.latitude ?? 37.5665,
        longitude: props.longitude ?? 126.978,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }}
      onPress={(e: MapPressEvent) => {
        const { latitude, longitude } = e.nativeEvent.coordinate
        props.onSelect(latitude, longitude)
      }}
    >
      {props.latitude != null && props.longitude != null && <>
        <Marker
          coordinate={{ latitude: props.latitude, longitude: props.longitude }}
          draggable
          onDragEnd={(e) => {
            const { latitude, longitude } = e.nativeEvent.coordinate
            props.onSelect(latitude, longitude)
          }}
        />
        <Circle
          center={{ latitude: props.latitude, longitude: props.longitude }}
          radius={props.radius}
          strokeColor={props.color}
          fillColor="rgba(0,122,255,0.1)"
        />
      </>}
    </MapView>
  )
})

export default StayMap
