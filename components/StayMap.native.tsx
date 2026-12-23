import React, { forwardRef } from 'react'
import AppMap from './map/AppMap'
import type { AppMapHandle } from './map/AppMap.types'
import { regionAround } from './map/mapGeometry'
import type { StayMapHandle, StayMapProps } from './StayMap.types'

const StayMap = forwardRef<StayMapHandle, StayMapProps>(function StayMap({ latitude, longitude, radius, color, onSelect }, ref) {
  const place = latitude != null && longitude != null ? { latitude, longitude } : null
  return (
    <AppMap
      ref={ref as React.Ref<AppMapHandle>} // the stay map offers only part of the map's methods
      initialRegion={place ? regionAround(place, radius) : { latitude: 37.5665, longitude: 126.978, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
      onPress={point => onSelect(point.latitude, point.longitude)}
      picked={place && { point: place, color, onMove: point => onSelect(point.latitude, point.longitude) }}
      circle={place && { center: place, radius, color }}
    />
  )
})

export default StayMap
