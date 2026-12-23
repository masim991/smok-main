import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import MapView, { Circle, Marker } from 'react-native-maps';
import { useTheme } from '@/contexts/ThemeContext';
import type { AppMapHandle, AppMapProps } from './AppMap.types';

// A bitmap pin is drawn once by the map; a view inside every marker is slow.
const ZONE_PIN = require('@/assets/images/zone-marker.png');
const PIN_OFFSET = { x: 0, y: -22 }; // the image is centred on the point

/** Apple Maps: free and needs no key. */
const AppMap = forwardRef<AppMapHandle, AppMapProps>(function AppMap(props, ref) {
  const { colors, theme } = useTheme();
  const { myLocation, picked, circle } = props;
  const mapRef = useRef<MapView | null>(null);
  useImperativeHandle(ref, () => ({
    animateToRegion: (region, duration) => mapRef.current?.animateToRegion(region, duration),
    getCenter: async () => (await mapRef.current?.getCamera())?.center,
  }), []);
  return (
    <MapView
      ref={mapRef}
      style={{ flex: 1 }}
      userInterfaceStyle={theme}
      initialRegion={props.initialRegion}
      onRegionChangeComplete={props.onRegionChange}
      onPress={e => props.onPress?.(e.nativeEvent.coordinate)}
      onLongPress={e => props.onLongPress?.(e.nativeEvent.coordinate)}
    >
      {myLocation && <Marker coordinate={myLocation} pinColor={colors.primary} />}
      {picked && (
        <Marker
          coordinate={picked.point}
          pinColor={picked.color}
          title={picked.title}
          draggable
          onDragEnd={e => picked.onMove(e.nativeEvent.coordinate)}
        />
      )}
      {props.zones?.map(zone => (
        <Marker
          key={zone.id}
          coordinate={zone.point}
          image={ZONE_PIN}
          centerOffset={PIN_OFFSET}
          title={zone.title}
          description={zone.lines.join(' · ')}
        />
      ))}
      {circle && <Circle center={circle.center} radius={circle.radius} strokeColor={circle.color} fillColor="rgba(0,122,255,0.1)" />}
    </MapView>
  );
});

export default AppMap;
