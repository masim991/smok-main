import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, AppState, Linking } from 'react-native';
import * as Location from 'expo-location';
import AppMap from './AppMap';
import type { AppMapHandle, Point, Region } from './AppMap.types';
import { useZoneVisits } from './useZoneVisits';
import { ZoneList } from './ZoneList';
import { ZoneReportForm } from './ZoneReportForm';
import { ZoneSheet } from './ZoneSheet';
import { List, LocateFixed } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';
import { fontSize, radius } from '@/components/ui/tokens';
import { notify } from '@/components/ui/dialogs';
import { useTheme } from '@/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import type { SmokingZone } from '@/lib/supabase';
import { fetchZonesInBounds } from '@/lib/zoneQueries';
import { zoneNames } from '@/lib/zoneText';
import { haversineDistance } from '@/lib/location';
import { useAuth } from '@/contexts/AuthContext';
import { notificationService } from '@/components/services/notifications/LocalNotifications';

// Shown when the phone does not give a position, so the zones can still be browsed: Seoul City Hall.
const FALLBACK_REGION: Region = { latitude: 37.5663, longitude: 126.9779, latitudeDelta: 0.03, longitudeDelta: 0.03 };
const SLOW_FIX_MS = 8000; // indoors a position can take very long; the map must not wait for it
const MAX_FIX_ERROR_M = 30; // half the radius that counts as being at a zone

export default function SmokingZonesMap() {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const mapRef = useRef<AppMapHandle | null>(null);
  const mapTouched = useRef(false);
  const [region, setRegion] = useState<Region | null>(null);
  const [myLocation, setMyLocation] = useState<Point | null>(null);
  // Why there is no position yet.
  const [noPosition, setNoPosition] = useState<'finding' | 'denied' | 'failed'>('finding');
  const [attempt, setAttempt] = useState(0);
  const [zones, setZones] = useState<SmokingZone[]>([]);
  const pins = useMemo(() => zones.map(z => ({ id: z.id, point: { latitude: z.latitude, longitude: z.longitude }, title: zoneNames(z, i18n.language)[0], kind: z.kind })), [zones, i18n.language]);
  const { checkZoneEntry, autoRecordError } = useZoneVisits(zones);
  // The zone itself, not its id: the loaded zones change while the map moves.
  const [openZone, setOpenZone] = useState<SmokingZone | null>(null);
  const closeZone = useCallback(() => setOpenZone(null), []);
  const [reporting, setReporting] = useState<SmokingZone | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [listVisible, setListVisible] = useState(false);
  const latestRef = useRef<{
    region: Region | null;
    fetchZones: (region: Region) => Promise<void>;
    checkZoneEntry: (position: Point) => void;
  } | null>(null);

  const requestId = useRef(0);
  const fetchZones = async (r: Region) => {
    const id = ++requestId.current; // a slow answer for an earlier view must not replace a newer one
    try {
      const found = await fetchZonesInBounds({
        latMin: r.latitude - r.latitudeDelta * 0.5,
        latMax: r.latitude + r.latitudeDelta * 0.5,
        lonMin: r.longitude - r.longitudeDelta * 0.5,
        lonMax: r.longitude + r.longitudeDelta * 0.5,
      });
      if (id !== requestId.current) return;
      setZones(found);
      setMapError(null);
    } catch (error) {
      if (id !== requestId.current) return;
      // Pins already on the map stay; moving the map tries again.
      console.warn('[zones] load failed', error);
      setMapError(t('map.loadFailed'));
    }
  };

  const onRegionChangeComplete = (r: Region) => {
    setRegion(r);
    fetchZones(r);
  };

  const askForLocation = () => Alert.alert(t('map.locationPermissionTitle'), t('map.locationPermissionBody'), [
    { text: t('common.close'), style: 'cancel' },
    { text: t('common.openPhoneSettings'), onPress: () => { void Linking.openSettings(); } },
  ]);

  const explainNoPosition = () => {
    if (noPosition === 'denied') return askForLocation();
    if (noPosition === 'failed') setAttempt(n => n + 1);
    notify(t('map.finding'));
  };

  latestRef.current = { region, fetchZones, checkZoneEntry };

  useEffect(() => {
    let disposed = false;
    let locationSubscription: Location.LocationSubscription | null = null;
    let lastFix: Point | null = null;
    let stopped = false; // denied or failed
    setNoPosition('finding');
    // The phone reports a position only after 10 m of movement, so the time spent standing still is checked here.
    const dwellTimer = setInterval(() => { if (lastFix) latestRef.current?.checkZoneEntry(lastFix); }, 15000);
    const handleFix = (loc: Location.LocationObject) => {
      if (disposed) return;
      if (typeof loc.coords.accuracy === 'number' && loc.coords.accuracy > MAX_FIX_ERROR_M) { lastFix = null; return; }
      const current = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
      lastFix = current;
      setMyLocation(current);
      latestRef.current?.checkZoneEntry(current);
    };
    // The user may have moved while the app was away, so the old position must not count as staying.
    const appState = AppState.addEventListener('change', state => {
      lastFix = null;
      // Location may have been turned on in the phone's settings meanwhile.
      if (state === 'active' && stopped) Location.getForegroundPermissionsAsync().then(now => { if (now.granted && !disposed) { setMapError(null); setAttempt(n => n + 1); } }).catch(() => {});
      if (state === 'active' && locationSubscription) Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest, mayShowUserSettingsDialog: false }).then(handleFix).catch(() => {});
    });
    const showFallback = async () => {
      if (disposed || latestRef.current?.region) return;
      setRegion(FALLBACK_REGION);
      await latestRef.current?.fetchZones(FALLBACK_REGION);
    };

    const slow = setTimeout(() => { void showFallback(); }, SLOW_FIX_MS);
    const start = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (disposed) return;
        if (status !== 'granted') {
          stopped = true;
          setNoPosition('denied');
          askForLocation();
          await showFallback();
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest, mayShowUserSettingsDialog: false });
        if (disposed) return;
        const initialRegion: Region = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        };
        // A map already shown while waiting goes to the position, unless the user has touched it or gone to a place from the list.
        const shown = latestRef.current?.region;
        if (!shown) setRegion(initialRegion);
        else if (!mapTouched.current && Math.abs(shown.latitude - FALLBACK_REGION.latitude) < 0.001 && Math.abs(shown.longitude - FALLBACK_REGION.longitude) < 0.001) mapRef.current?.animateToRegion(initialRegion, 500);
        setMyLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        if (!shown) await latestRef.current?.fetchZones(initialRegion);
        if (disposed) return;
        try { await notificationService.requestPermissions(); } catch {}
        if (disposed) return;
        const subscription = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Highest, distanceInterval: 10, timeInterval: 5000, mayShowUserSettingsDialog: false },
          handleFix
        );
        if (disposed) subscription.remove();
        else locationSubscription = subscription;
      } catch (error) {
        if (!disposed) {
          stopped = true;
          setNoPosition('failed');
          await showFallback();
          console.warn('[zones] position failed', error);
          setMapError(t('map.positionFailed'));
        }
      }
    };
    void start();
    return () => {
      disposed = true;
      clearTimeout(slow);
      clearInterval(dwellTimer);
      appState.remove();
      locationSubscription?.remove();
    };
  }, [attempt]);

  const centerOnMe = async () => {
    if (!myLocation) return explainNoPosition();
    if (!mapRef.current) return;
    mapRef.current.animateToRegion({
      latitude: myLocation.latitude,
      longitude: myLocation.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    }, 500);
  };

  // Above the middle, because the details cover the lower part of the map.
  const aboveSheet = (zone: SmokingZone, latitudeDelta: number): Point => ({ latitude: zone.latitude - latitudeDelta * 0.2, longitude: zone.longitude });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {(mapError || autoRecordError) && <View style={[styles.header, { backgroundColor: colors.surface }]}>
        {mapError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{mapError}</Text>}
        {autoRecordError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{t('map.autoRecordFailed')}: {autoRecordError}</Text>}
      </View>}
      <View style={{ flex: 1 }} onTouchStart={() => { if (region) mapTouched.current = true; }}>
        {region ? null : (
          <View style={styles.finding} accessible accessibilityLiveRegion="polite" accessibilityLabel={t('map.finding')}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={{ color: colors.text, fontSize: fontSize.bodyLarge }}>{t('map.finding')}</Text>
          </View>
        )}
        {region && (
          <AppMap
            ref={mapRef}
            initialRegion={region}
            onRegionChange={onRegionChangeComplete}
            onPress={closeZone}
            myLocation={myLocation}
            zones={pins}
            selectedZone={openZone?.id}
            onZonePress={id => {
              const zone = zones.find(z => z.id === id);
              if (!zone) return;
              setOpenZone(zone);
              mapRef.current?.centerOn(aboveSheet(zone, region.latitudeDelta), 300);
            }}
          />
        )}
      </View>

      {openZone ? (
        <ZoneSheet
          zone={openZone}
          away={myLocation ? haversineDistance(myLocation, openZone) : null}
          onClose={closeZone}
          onReport={user ? () => setReporting(openZone) : undefined}
        />
      ) : (
        <View pointerEvents="box-none" style={styles.controls}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('map.goToMe')}
            style={[styles.locate, { backgroundColor: colors.surface, borderColor: colors.control }]}
            onPress={centerOnMe}
          >
            <LocateFixed size={24} color={colors.primary} />
          </TouchableOpacity>
          <View pointerEvents="box-none" style={styles.row}>
            <View style={[styles.onMap, { backgroundColor: colors.surface }]}>
              <Button variant="secondary" icon={<List size={20} color={colors.text} />} label={t('map.list')} accessibilityLabel={t('map.viewZones')} onPress={() => setListVisible(true)} />
            </View>
          </View>
        </View>
      )}

      {reporting ? <ZoneReportForm zone={reporting} onClose={() => setReporting(null)} /> : null}

      {listVisible ? (
        <ZoneList
          zones={zones}
          loadError={mapError}
          myLocation={myLocation}
          onClose={() => setListVisible(false)}
          onShow={zone => {
            setListVisible(false);
            setOpenZone(zone);
            mapRef.current?.animateToRegion({ ...aboveSheet(zone, 0.01), latitudeDelta: 0.01, longitudeDelta: 0.01 }, 500);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  finding: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  header: { paddingTop: 16, paddingHorizontal: 24, paddingBottom: 16 },
  controls: { position: 'absolute', bottom: 16, left: 16, right: 16, gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Under a secondary button, which is see-through.
  onMap: { borderRadius: radius.sm },
  locate: { alignSelf: 'flex-end', width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
