import React, { useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from '@/lib/errorMessage';
import { View, Text, StyleSheet, TouchableOpacity, Alert, AppState, Linking, ScrollView, TextInput, Modal } from 'react-native';
import type { MapPressEvent, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { DARK_MAP_STYLE } from './darkMapStyle';
import { mapAvailable } from './mapAvailable';
import { KeyboardAvoider } from '@/components/ui/KeyboardAvoider';
import { useTheme } from '@/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import { supabase, type SmokingZone } from '@/lib/supabase';
import { fetchZonesInBounds, forgetZones } from '@/lib/zoneQueries';
import { zoneLines } from '@/lib/zoneText';
import { useAuth } from '@/contexts/AuthContext';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { useSettings } from '@/contexts/SettingsContext';
import { useData } from '@/components/contexts/DataContext';
import { useDetection } from '@/contexts/DetectionContext';

// A bitmap pin is drawn once by the map; a view inside every marker is slow and can stay blank on Android.
const ZONE_PIN = require('@/assets/images/zone-marker.png');
const PIN_ANCHOR = { x: 0.5, y: 1 };
const PIN_OFFSET = { x: 0, y: -22 }; // iOS ignores anchor and centres the image

// Shown when the phone does not give a position, so the zones can still be browsed: Seoul City Hall.
const FALLBACK_REGION: Region = { latitude: 37.5663, longitude: 126.9779, latitudeDelta: 0.03, longitudeDelta: 0.03 };
const MAX_FIX_ERROR_M = 30; // half the radius that counts as being at a zone

export default function SmokingZonesMap() {
  const { colors, theme } = useTheme();
  const { t } = useTranslation();
  const { detectionMode } = useSettings();
  const { report } = useDetection();
  const { addEntry } = useData();
  const { user } = useAuth();
  const mapRef = useRef<any>(null);
  const MapView = useMemo(() => require('react-native-maps').default, []);
  const Marker = useMemo(() => require('react-native-maps').Marker, []);
  const [region, setRegion] = useState<Region | null>(null);
  const [myLocation, setMyLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [zones, setZones] = useState<SmokingZone[]>([]);
  const [mapError, setMapError] = useState<string | null>(null);
  const [autoRecordError, setAutoRecordError] = useState<string | null>(null);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [locationChoiceVisible, setLocationChoiceVisible] = useState(false);
  const [listVisible, setListVisible] = useState(false);
  const [editTarget, setEditTarget] = useState<SmokingZone | null>(null);
  const [pendingCoord, setPendingCoord] = useState<{ latitude: number; longitude: number } | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [selectingOnMap, setSelectingOnMap] = useState(false);
  const latestRef = useRef<{
    region: Region | null;
    fetchZones: (region: Region) => Promise<void>;
    checkZoneEntry: (position: { latitude: number; longitude: number }) => void;
  } | null>(null);

  const chooseUseMyLocation = () => {
    if (myLocation) setPendingCoord(myLocation);
    else if (region) setPendingCoord({ latitude: region.latitude, longitude: region.longitude });
    setLocationChoiceVisible(false);
    setNewTitle('');
    setNewDesc('');
    setAddModalVisible(true);
    setSelectingOnMap(false);
  };

  const choosePickOnMap = () => {
    if (region) setPendingCoord({ latitude: region.latitude, longitude: region.longitude });
    setLocationChoiceVisible(false);
    setNewTitle('');
    setNewDesc('');
    setAddModalVisible(true);
    setSelectingOnMap(true);
  };

  const deleteZone = async (z: SmokingZone) => {
    try {
      const { error } = await supabase.from('smoking_zones').delete().eq('id', z.id);
      if (error) throw error;
      forgetZones();
      if (region) fetchZones(region);
    } catch (e: any) {
      Alert.alert(t('common.error'), errorMessage(e));
    }
  };

  const updateZone = async () => {
    if (!editTarget) return;
    try {
      const { error } = await supabase
        .from('smoking_zones')
        .update({ title: newTitle, description: newDesc })
        .eq('id', editTarget.id);
      if (error) throw error;
      setEditTarget(null);
      setAddModalVisible(false);
      forgetZones();
      if (region) fetchZones(region);
    } catch (e: any) {
      Alert.alert(t('common.error'), errorMessage(e));
    }
  };

  const notifiedZoneIdsRef = useRef<Set<string>>(new Set());
  const dwellMapRef = useRef<Map<string, { entryTime: number; notified3min: boolean; counted: boolean; attempts: number }>>(new Map());

  const distanceMeters = (a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) => {
    const toRad = (x: number) => (x * Math.PI) / 180;
    const R = 6371000; // meters
    const dLat = toRad(b.latitude - a.latitude);
    const dLon = toRad(b.longitude - a.longitude);
    const la1 = toRad(a.latitude);
    const la2 = toRad(b.latitude);
    const sinDLat = Math.sin(dLat / 2);
    const sinDLon = Math.sin(dLon / 2);
    const h = sinDLat * sinDLat + Math.cos(la1) * Math.cos(la2) * sinDLon * sinDLon;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  };

  // One cigarette per zone entry: logged now in auto mode, otherwise queued for review on Home.
  // The id is fixed per visit, so a retry cannot log it twice.
  const recordVisit = (z: SmokingZone, rec: { entryTime: number; counted: boolean; attempts: number }) => {
    if (detectionMode === 'off' || rec.counted) return;
    rec.counted = true;
    rec.attempts += 1;
    const note = `[#geo] zone=${z.title || z.id}; dwell>=3m`;
    const visit = `zone:${z.id}:${rec.entryTime}`;
    const write = detectionMode === 'auto'
      ? addEntry(1, note, { id: visit })
      : report({ note, stayKey: visit, detectedAt: new Date().toISOString() });
    write.then(() => setAutoRecordError(null)).catch(error => {
      setAutoRecordError(errorMessage(error));
      rec.counted = false;
    });
  };

  const checkZoneEntry = (current: { latitude: number; longitude: number }) => {
    const ENTER_RADIUS_M = 60; // meters
    for (const z of zones) {
      const d = distanceMeters(current, { latitude: z.latitude, longitude: z.longitude });
      if (d <= ENTER_RADIUS_M) {
        // Zones can overlap (39 m apart at one station), so one visit alerts and counts once, not once per zone.
        const others = zones.filter(o => o.id !== z.id);
        if (!notifiedZoneIdsRef.current.has(z.id) && !others.some(o => notifiedZoneIdsRef.current.has(o.id))) {
          notifiedZoneIdsRef.current.add(z.id);
          notificationService.scheduleEncouragementNotification(t('place.nearZone'), 0);
        }
        const now = Date.now();
        const rec = dwellMapRef.current.get(z.id);
        if (!rec) {
          dwellMapRef.current.set(z.id, { entryTime: now, notified3min: false, counted: false, attempts: 0 });
        } else {
          const elapsed = now - rec.entryTime;
          if (!rec.notified3min && elapsed >= 3 * 60 * 1000 && !others.some(o => dwellMapRef.current.get(o.id)?.notified3min)) {
            notificationService.scheduleEncouragementNotification(t('place.dwellCheck'), 0);
            rec.notified3min = true;
            recordVisit(z, rec);
          } else if (rec.attempts > 0 && rec.attempts < 3) {
            recordVisit(z, rec); // the earlier write failed
          }
        }
      } else {
        if (notifiedZoneIdsRef.current.has(z.id) && d > ENTER_RADIUS_M * 2) {
          notifiedZoneIdsRef.current.delete(z.id);
        }
        if (d > ENTER_RADIUS_M * 2) {
          dwellMapRef.current.delete(z.id);
        }
      }
    }
  };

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

  latestRef.current = { region, fetchZones, checkZoneEntry };

  useEffect(() => {
    let disposed = false;
    let locationSubscription: Location.LocationSubscription | null = null;
    let lastFix: { latitude: number; longitude: number } | null = null;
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
      if (state === 'active' && locationSubscription) Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest, mayShowUserSettingsDialog: false }).then(handleFix).catch(() => {});
    });
    const showFallback = async () => {
      if (disposed || latestRef.current?.region) return;
      setRegion(FALLBACK_REGION);
      await latestRef.current?.fetchZones(FALLBACK_REGION);
    };

    const start = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (disposed) return;
        if (status !== 'granted') {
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
        setRegion(initialRegion);
        setMyLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        await latestRef.current?.fetchZones(initialRegion);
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
          await showFallback();
          setMapError(errorMessage(error));
        }
      }
    };
    void start();
    return () => {
      disposed = true;
      clearInterval(dwellTimer);
      appState.remove();
      locationSubscription?.remove();
    };
  }, []);

  const centerOnMe = async () => {
    if (!myLocation) return askForLocation();
    if (!mapRef.current) return;
    mapRef.current.animateToRegion({
      latitude: myLocation.latitude,
      longitude: myLocation.longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    }, 500);
  };

  const handleLongPress = (e: MapPressEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setPendingCoord({ latitude, longitude });
    setNewTitle('');
    setNewDesc('');
    setAddModalVisible(true);
  };

  const saveZone = async () => {
    let coord = pendingCoord;
    if (!coord && region) {
      coord = { latitude: region.latitude, longitude: region.longitude };
    }
    if (!coord || !user) return; // the server accepts only the signed-in member as the owner
    try {
      const { error } = await supabase.from('smoking_zones').insert({
        title: newTitle || t('map.zoneTitle'),
        description: newDesc || null,
        latitude: coord.latitude,
        longitude: coord.longitude,
        created_by: user.id,
      });
      if (error) {
        Alert.alert(t('common.error'), `${t('map.addFailed')}: ${errorMessage(error)}`);
        return;
      }
      Alert.alert(t('map.added'));
      setPendingCoord(null);
      forgetZones();
      if (region) fetchZones(region);
    } catch (e: any) {
      Alert.alert(t('common.error'), `${t('map.addFailed')}: ${errorMessage(e)}`);
    } finally {
      setAddModalVisible(false);
      setSelectingOnMap(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {(mapError || autoRecordError) && <View style={[styles.header, { backgroundColor: colors.surface }]}>
        {mapError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{mapError}</Text>}
        {autoRecordError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{t('map.autoRecordFailed')}: {autoRecordError}</Text>}
      </View>}
      <View style={{ flex: 1 }}>
        {!mapAvailable && (
          <Text style={{ color: colors.text, fontSize: 16, textAlign: 'center', padding: 24 }}>{t('map.unavailable')}</Text>
        )}
        {region && mapAvailable && (
          <MapView
            userInterfaceStyle={theme}
            customMapStyle={theme === 'dark' ? DARK_MAP_STYLE : []}
            ref={mapRef}
            style={{ flex: 1 }}
            initialRegion={region}
            onRegionChangeComplete={onRegionChangeComplete}
            onLongPress={handleLongPress}
            onPress={(e: MapPressEvent) => {
              if (selectingOnMap) {
                const { latitude, longitude } = e.nativeEvent.coordinate;
                setPendingCoord({ latitude, longitude });
              }
            }}
          >
            {myLocation && (
              <Marker coordinate={myLocation} pinColor={colors.primary} />
            )}
            {pendingCoord && (
              <Marker
                coordinate={pendingCoord}
                pinColor={colors.warning}
                title={t('map.newZone')}
                draggable
                onDragEnd={(e: MapPressEvent) => {
                  const { latitude, longitude } = e.nativeEvent.coordinate;
                  setPendingCoord({ latitude, longitude });
                }}
              />
            )}
            {zones.map((z) => (
              <Marker
                key={z.id}
                coordinate={{ latitude: z.latitude, longitude: z.longitude }}
                image={ZONE_PIN}
                anchor={PIN_ANCHOR}
                centerOffset={PIN_OFFSET}
                title={z.title}
                description={zoneLines(z, t).join(' · ')}
              />
            ))}
          </MapView>
        )}
        {selectingOnMap && (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 24, height: 24 }}>
              <View style={{ position: 'absolute', left: 11, top: 0, bottom: 0, width: 2, backgroundColor: colors.primary, borderRadius: 1 }} />
              <View style={{ position: 'absolute', top: 11, left: 0, right: 0, height: 2, backgroundColor: colors.primary, borderRadius: 1 }} />
            </View>
          </View>
        )}
      </View>

      <View style={[styles.fabRow, { backgroundColor: 'transparent' }]}>
        {mapAvailable && (
          <TouchableOpacity style={[styles.fab, { backgroundColor: colors.primary }]} onPress={centerOnMe}>
            <Text style={[styles.fabText, { color: colors.onPrimary }]}>{t('map.useMyLocation')}</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.fab, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}
          onPress={() => setLocationChoiceVisible(true)}
        >
          <Text style={[styles.fabText, { color: colors.text }]}>{t('map.addZone')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.fab, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]} onPress={() => setListVisible(true)}>
          <Text style={[styles.fabText, { color: colors.text }]}>{t('map.viewZones')}</Text>
        </TouchableOpacity>
        {mapAvailable && (
          <TouchableOpacity
            style={[styles.fab, { backgroundColor: selectingOnMap ? colors.error : colors.surface, borderWidth: 1, borderColor: colors.border }]}
            onPress={() => setSelectingOnMap((v) => !v)}
          >
            <Text style={[styles.fabText, { color: selectingOnMap ? colors.onStatus : colors.text }]}>{selectingOnMap ? t('map.exitSelectMode') : t('map.pickOnMap')}</Text>
          </TouchableOpacity>
        )}
        {selectingOnMap && (
          <TouchableOpacity
            style={[styles.fab, { backgroundColor: colors.primary }]}
            onPress={() => {
              setNewTitle('');
              setNewDesc('');
              setAddModalVisible(true);
            }}
          >
            <Text style={[styles.fabText, { color: colors.onPrimary }]}>{t('map.confirmCenter')}</Text>
          </TouchableOpacity>
        )}
      </View>

      <Modal visible={addModalVisible} transparent animationType="fade" onRequestClose={() => setAddModalVisible(false)}>
        <KeyboardAvoider style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.inputLabel, { color: colors.text }]}>{t('map.zoneTitle')}</Text>
            <TextInput value={newTitle} onChangeText={setNewTitle} maxLength={100} style={[styles.input, { borderColor: colors.border, color: colors.text }]} placeholderTextColor={colors.textSecondary} />
            <Text style={[styles.inputLabel, { color: colors.text, marginTop: 12 }]}>{t('map.zoneDescription')}</Text>
            <TextInput value={newDesc} onChangeText={setNewDesc} maxLength={300} style={[styles.input, { borderColor: colors.border, color: colors.text }]} placeholderTextColor={colors.textSecondary} />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 }}>
              <TouchableOpacity onPress={() => { setAddModalVisible(false); setEditTarget(null); }} style={[styles.modalBtn, { borderColor: colors.border }]}>
                <Text style={{ color: colors.text }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { editTarget ? updateZone() : saveZone(); }} style={[styles.modalBtn, { backgroundColor: colors.primary, marginLeft: 8 }]}> 
                <Text style={{ color: colors.onPrimary }}>{t('common.save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoider>
      </Modal>

      <Modal visible={locationChoiceVisible} transparent animationType="fade" onRequestClose={() => setLocationChoiceVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.text }]}>{t('map.chooseLocation')}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 }}>
              <TouchableOpacity onPress={() => setLocationChoiceVisible(false)} style={[styles.modalBtn, { borderColor: colors.border }]}> 
                <Text style={{ color: colors.text }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              {mapAvailable && (
                <TouchableOpacity onPress={choosePickOnMap} style={[styles.modalBtn, { backgroundColor: colors.surface, borderColor: colors.border, marginLeft: 8 }]}> 
                  <Text style={{ color: colors.text }}>{t('map.pickOnMap')}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={chooseUseMyLocation} style={[styles.modalBtn, { backgroundColor: colors.primary, marginLeft: 8 }]}> 
                <Text style={{ color: colors.onPrimary }}>{t('map.useMyLocation')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal visible={listVisible} transparent animationType="fade" onRequestClose={() => setListVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.border, maxHeight: '70%' }]}>
            <Text style={[styles.title, { color: colors.text }]}>{t('map.zonesList')}</Text>
            <ScrollView style={{ marginTop: 12 }}>
              {zones.length === 0 ? (
                <Text style={{ color: colors.textSecondary }}>{t('map.noZones')}</Text>
              ) : (
                zones.map((z) => {
                  const isMine = !!user && z.created_by === user.id;
                  return (
                    <View key={z.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}>
                      <Text style={{ color: colors.text, fontWeight: '600' }}>{z.title}</Text>
                      {zoneLines(z, t).map(line => <Text key={line} style={{ color: colors.textSecondary }}>{line}</Text>)}
                      <View style={{ flexDirection: 'row', marginTop: 8 }}>
                        {mapAvailable && (
                          <TouchableOpacity
                            style={[styles.modalBtn, { borderColor: colors.border }]}
                            onPress={() => {
                              setListVisible(false);
                              setRegion((r) => r ? { ...r, latitude: z.latitude, longitude: z.longitude } : r);
                              setTimeout(() => {
                                mapRef.current?.animateToRegion({ latitude: z.latitude, longitude: z.longitude, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 500);
                              }, 0);
                            }}
                          >
                            <Text style={{ color: colors.text }}>{t('map.centerHere')}</Text>
                          </TouchableOpacity>
                        )}
                        {isMine && (
                          <>
                            <TouchableOpacity
                              style={[styles.modalBtn, { borderColor: colors.border, marginLeft: 8 }]}
                              onPress={() => {
                                setEditTarget(z);
                                setNewTitle(z.title);
                                setNewDesc(z.description || '');
                                setListVisible(false);
                                setAddModalVisible(true);
                              }}
                            >
                              <Text style={{ color: colors.text }}>{t('map.edit')}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[styles.modalBtn, { backgroundColor: colors.error, marginLeft: 8 }]}
                              onPress={() => {
                                Alert.alert(t('map.deleteTitle'), t('map.deleteConfirm'), [
                                  { text: t('common.cancel'), style: 'cancel' },
                                  { text: t('map.delete'), style: 'destructive', onPress: () => deleteZone(z) },
                                ]);
                              }}
                            >
                              <Text style={{ color: colors.onStatus }}>{t('map.delete')}</Text>
                            </TouchableOpacity>
                          </>
                        )}
                      </View>
                    </View>
                  );
                })
              )}
            </ScrollView>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
              <TouchableOpacity onPress={() => setListVisible(false)} style={[styles.modalBtn, { borderColor: colors.border }]}> 
                <Text style={{ color: colors.text }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingTop: 16, paddingHorizontal: 24, paddingBottom: 16 },
  title: { fontSize: 24, fontWeight: '700' },
  fabRow: { position: 'absolute', bottom: 24, left: 16, right: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  fab: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, marginRight: 8, marginBottom: 8, maxWidth: '48%' },
  fabText: { fontSize: 12, fontWeight: '700' },
  modalBackdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalContent: { width: '86%', borderRadius: 12, borderWidth: 1, padding: 16 },
  inputLabel: { fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 6 },
  modalBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, borderWidth: 1 },
});
