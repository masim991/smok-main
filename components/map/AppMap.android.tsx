import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Camera, GeoJSONSource, Images, Layer, Map, Marker, ViewAnnotation, type CameraRef, type MapRef, type PixelPoint } from '@maplibre/maplibre-react-native';
import type { StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { circlePolygon, regionToBounds, viewToRegion } from './mapGeometry';
import { loadMapStyle } from './mapStyle';
import type { AppMapHandle, AppMapProps, Point } from './AppMap.types';

const ZONE_IMAGES = { zone: require('@/assets/images/zone-marker.png') };
const PIN_HEIGHT = 44; // the bubble sits above the pin; the library's own offset counts screen pixels, not dp
const toLngLat = (p: Point): [number, number] => [p.longitude, p.latitude];
const toPoint = ([longitude, latitude]: [number, number]): Point => ({ latitude, longitude });

/** MapLibre with OpenFreeMap: free, without a key or a billing account. */
const AppMap = forwardRef<AppMapHandle, AppMapProps>(function AppMap(props, ref) {
  const { colors, theme } = useTheme();
  const { t, i18n } = useTranslation();
  const { zones, myLocation, picked, circle } = props;
  const camera = useRef<CameraRef | null>(null);
  const map = useRef<MapRef | null>(null);
  const [style, setStyle] = useState<StyleSpecification | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [openZone, setOpenZone] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    setFailed(false);
    loadMapStyle(theme, i18n.language)
      .then(next => { if (current) setStyle(next); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [theme, i18n.language, attempt]);

  useImperativeHandle(ref, () => ({
    animateToRegion: (region, duration) => camera.current?.fitBounds(regionToBounds(region), { duration }),
    getCenter: async () => {
      const center = await map.current?.getCenter();
      return center && toPoint(center);
    },
  }), []);

  const pins = useMemo((): GeoJSON.FeatureCollection => ({
    type: 'FeatureCollection',
    features: (zones ?? []).map(zone => ({
      type: 'Feature', properties: { zone: zone.id }, geometry: { type: 'Point', coordinates: toLngLat(zone.point) },
    })),
  }), [zones]);
  // The library reports every pin near the finger, in no useful order: open the one whose picture is closest to it.
  const openNearest = async ([x, y]: PixelPoint, ids: unknown[]) => {
    const near = await Promise.all((zones ?? []).filter(zone => ids.includes(zone.id)).map(async zone => {
      const [px, py] = await map.current!.project(toLngLat(zone.point));
      return { id: zone.id, away: Math.hypot(px - x, py - PIN_HEIGHT / 2 - y) };
    }));
    setOpenZone(near.sort((a, b) => a.away - b.away)[0]?.id ?? null);
  };
  const open = zones?.find(zone => zone.id === openZone);

  if (!style) {
    return (
      <View style={styles.center}>
        {failed ? (
          <>
            <Text accessibilityRole="alert" style={{ color: colors.text, fontSize: 16, textAlign: 'center' }}>{t('map.mapFailed')}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setAttempt(n => n + 1)} style={styles.retry}>
              <Text style={{ color: colors.primary, fontSize: 16, fontWeight: '700' }}>{t('sync.retry')}</Text>
            </TouchableOpacity>
          </>
        ) : <ActivityIndicator color={colors.primary} />}
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Map
        ref={map}
        style={{ flex: 1 }}
        mapStyle={style}
        logo={false}
        attribution={false}
        touchPitch={false}
        touchRotate={false}
        onPress={e => {
          setOpenZone(null);
          props.onPress?.(toPoint(e.nativeEvent.lngLat));
        }}
        onLongPress={e => props.onLongPress?.(toPoint(e.nativeEvent.lngLat))}
        onRegionDidChange={e => props.onRegionChange?.(viewToRegion(e.nativeEvent))}
      >
        <Camera ref={camera} initialViewState={{ bounds: regionToBounds(props.initialRegion) }} />
        <Images images={ZONE_IMAGES} />
        {circle && (
          <GeoJSONSource id="stay-circle" data={circlePolygon(circle.center, circle.radius)}>
            <Layer id="stay-circle-fill" type="fill" paint={{ 'fill-color': circle.color, 'fill-opacity': 0.15 }} />
            <Layer id="stay-circle-line" type="line" paint={{ 'line-color': circle.color, 'line-width': 2 }} />
          </GeoJSONSource>
        )}
        <GeoJSONSource
          id="zones"
          data={pins}
          onPress={e => {
            e.stopPropagation();
            openNearest(e.nativeEvent.point, e.nativeEvent.features.map(f => f.properties?.zone)).catch(() => setOpenZone(null));
          }}
        >
          <Layer id="zone-pins" type="symbol" layout={{ 'icon-image': 'zone', 'icon-anchor': 'bottom', 'icon-allow-overlap': true }} />
        </GeoJSONSource>
        {myLocation && (
          <Marker lngLat={toLngLat(myLocation)}>
            <View accessibilityLabel={t('map.myLocation')} style={[styles.me, { backgroundColor: colors.primary }]} />
          </Marker>
        )}
        {picked && (
          <ViewAnnotation lngLat={toLngLat(picked.point)} draggable onDragEnd={e => picked.onMove(toPoint(e.nativeEvent.lngLat))}>
            <View accessibilityLabel={picked.title} style={[styles.picked, { backgroundColor: picked.color }]} />
          </ViewAnnotation>
        )}
        {open && (
          <Marker lngLat={toLngLat(open.point)} anchor="bottom">
            <View style={{ paddingBottom: PIN_HEIGHT }}>
              <View accessibilityLiveRegion="polite" style={[styles.callout, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>{open.title}</Text>
                {open.lines.map(line => <Text key={line} style={{ color: colors.textSecondary, fontSize: 13 }}>{line}</Text>)}
              </View>
            </View>
          </Marker>
        )}
      </Map>
      <Text
        accessibilityRole="link"
        onPress={() => { void Linking.openURL('https://www.openstreetmap.org/copyright'); }}
        style={[styles.credit, { backgroundColor: colors.surface, color: colors.textSecondary }]}
      >
        © OpenMapTiles © OpenStreetMap
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  retry: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 },
  me: { width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: '#fff' },
  picked: { width: 28, height: 28, borderRadius: 14, borderWidth: 4, borderColor: '#fff' },
  callout: { maxWidth: 260, borderWidth: 1, borderRadius: 10, padding: 10 },
  credit: { position: 'absolute', top: 0, right: 0, fontSize: 11, paddingHorizontal: 6, paddingVertical: 2, opacity: 0.9 },
});

export default AppMap;
