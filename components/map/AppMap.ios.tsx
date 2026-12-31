import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import MapView, { Circle, Marker } from 'react-native-maps';
import { useTheme } from '@/contexts/ThemeContext';
import type { AppMapHandle, AppMapProps } from './AppMap.types';
import { ZONE_PINS } from './zonePins';

const PIN_OFFSET = { x: 0, y: -22 }; // the image is centred on the point
// Apple's logo and legal link must stay visible above the buttons on the zone map.
const ABOVE_BUTTONS = { top: 8, left: 8, right: 8, bottom: 72 };

/** Apple Maps: free and needs no key. */
const AppMap = forwardRef<AppMapHandle, AppMapProps>(function AppMap(props, ref) {
  const { colors, theme } = useTheme();
  const { t } = useTranslation();
  const { myLocation, picked, circle } = props;
  const mapRef = useRef<MapView | null>(null);
  useImperativeHandle(ref, () => ({
    animateToRegion: (region, duration) => mapRef.current?.animateToRegion(region, duration),
    centerOn: (center, duration) => mapRef.current?.animateCamera({ center }, { duration }),
  }), []);
  return (
    <MapView
      ref={mapRef}
      style={{ flex: 1 }}
      userInterfaceStyle={theme}
      mapPadding={props.zones ? ABOVE_BUTTONS : undefined}
      initialRegion={props.initialRegion}
      onRegionChangeComplete={props.onRegionChange}
      // Apple Maps reports a tap on a pin here as well.
      onPress={e => { if (e.nativeEvent.action !== 'marker-press') props.onPress?.(e.nativeEvent.coordinate); }}
    >
      {myLocation && (
        <Marker coordinate={myLocation} accessibilityLabel={t('map.myLocation')}>
          <View style={[styles.me, { backgroundColor: colors.primary }]} />
        </Marker>
      )}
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
          image={ZONE_PINS[zone.kind]}
          centerOffset={PIN_OFFSET}
          zIndex={zone.id === props.selectedZone ? 1 : 0}
          accessibilityLabel={zone.title}
          onPress={() => props.onZonePress?.(zone.id)}
        />
      ))}
      {circle && <Circle center={circle.center} radius={circle.radius} strokeColor={circle.color} fillColor="rgba(0,122,255,0.1)" />}
    </MapView>
  );
});

const styles = StyleSheet.create({
  me: { width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: '#fff' },
});

export default AppMap;
