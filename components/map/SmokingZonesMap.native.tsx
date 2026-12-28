import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { errorMessage } from '@/lib/errorMessage';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Image, AppState, Linking, ScrollView, TextInput, Modal } from 'react-native';
import * as Location from 'expo-location';
import AppMap from './AppMap';
import type { AppMapHandle, Point, Region } from './AppMap.types';
import { ZONE_PINS } from './zonePins';
import { ZoneReportForm } from './ZoneReportForm';
import { ZoneSheet } from './ZoneSheet';
import { List, LocateFixed, Plus } from 'lucide-react-native';
import { useBackToClose } from '@/components/useBackToClose';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { radius } from '@/components/ui/tokens';
import { notify } from '@/components/ui/dialogs';
import { KeyboardAvoider } from '@/components/ui/KeyboardAvoider';
import { useTheme } from '@/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import { supabase, type SmokingZone } from '@/lib/supabase';
import { fetchZonesInBounds, forgetZones } from '@/lib/zoneQueries';
import { distanceText, zoneLines, zoneNames } from '@/lib/zoneText';
import { useAuth } from '@/contexts/AuthContext';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { useSettings } from '@/contexts/SettingsContext';
import { useData } from '@/components/contexts/DataContext';
import { useDetection } from '@/contexts/DetectionContext';

// Shown when the phone does not give a position, so the zones can still be browsed: Seoul City Hall.
const FALLBACK_REGION: Region = { latitude: 37.5663, longitude: 126.9779, latitudeDelta: 0.03, longitudeDelta: 0.03 };
const MAX_FIX_ERROR_M = 30; // half the radius that counts as being at a zone

export default function SmokingZonesMap() {
  const { colors } = useTheme();
  const { t, i18n } = useTranslation();
  const { detectionMode } = useSettings();
  const { report } = useDetection();
  const { addEntry } = useData();
  const { user } = useAuth();
  const mapRef = useRef<AppMapHandle | null>(null);
  const [region, setRegion] = useState<Region | null>(null);
  const [myLocation, setMyLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [zones, setZones] = useState<SmokingZone[]>([]);
  const pins = useMemo(() => zones.map(z => ({ id: z.id, point: { latitude: z.latitude, longitude: z.longitude }, title: zoneNames(z, i18n.language)[0], kind: z.kind })), [zones, i18n.language]);
  // The zone itself, not its id: the loaded zones change while the map moves.
  const [openZone, setOpenZone] = useState<SmokingZone | null>(null);
  const closeZone = useCallback(() => setOpenZone(null), []);
  const [reporting, setReporting] = useState<SmokingZone | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [autoRecordError, setAutoRecordError] = useState<string | null>(null);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [added, setAdded] = useState(false);
  useEffect(() => {
    if (!added) return;
    const id = setTimeout(() => setAdded(false), 5000);
    return () => clearTimeout(id);
  }, [added]);
  const [locationChoiceVisible, setLocationChoiceVisible] = useState(false);
  const [listVisible, setListVisible] = useState(false);
  const [editTarget, setEditTarget] = useState<SmokingZone | null>(null);
  const [pendingCoord, setPendingCoord] = useState<{ latitude: number; longitude: number } | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [selectingOnMap, setSelectingOnMap] = useState(false);
  const stopSelecting = useCallback(() => setSelectingOnMap(false), []);
  useBackToClose(selectingOnMap ? stopSelecting : null);
  const latestRef = useRef<{
    region: Region | null;
    fetchZones: (region: Region) => Promise<void>;
    checkZoneEntry: (position: { latitude: number; longitude: number }) => void;
  } | null>(null);

  const chooseUseMyLocation = () => {
    setLocationChoiceVisible(false);
    if (!myLocation) return askForLocation(); // never save the middle of the map as "my location"
    setPendingCoord(myLocation);
    setNewTitle('');
    setNewDesc('');
    setAddModalVisible(true);
    setSelectingOnMap(false);
  };

  const choosePickOnMap = () => {
    setLocationChoiceVisible(false);
    setPendingCoord(null);
    setSelectingOnMap(true);
  };

  const deleteZone = async (z: SmokingZone) => {
    try {
      const { error } = await supabase.from('smoking_zones').delete().eq('id', z.id);
      if (error) throw error;
      forgetZones();
      if (region) fetchZones(region);
    } catch (e: any) {
      notify(t('common.error'), errorMessage(e));
    }
  };

  const updateZone = async () => {
    if (!editTarget) return;
    try {
      const { error } = await supabase
        .from('smoking_zones')
        .update({ title: newTitle.trim(), description: newDesc })
        .eq('id', editTarget.id);
      if (error) throw error;
      setEditTarget(null);
      setAddModalVisible(false);
      forgetZones();
      if (region) fetchZones(region);
    } catch (e: any) {
      notify(t('common.error'), errorMessage(e));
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

  // Nearest first once the position is known.
  const listed = zones.map(zone => ({ zone, away: myLocation ? distanceMeters(myLocation, zone) : null })).sort((a, b) => (a.away ?? 0) - (b.away ?? 0));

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
          console.warn('[zones] position failed', error);
          setMapError(t('map.positionFailed'));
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

  // Above the middle, because the details cover the lower part of the map.
  const aboveSheet = (zone: SmokingZone, latitudeDelta: number): Point => ({ latitude: zone.latitude - latitudeDelta * 0.2, longitude: zone.longitude });

  const handleLongPress = (point: Point) => {
    closeZone();
    setPendingCoord(point);
    setNewTitle('');
    setNewDesc('');
    setAddModalVisible(true);
  };

  const confirmCenter = async () => {
    // `region` is only updated once the map has stopped, so the spot under the cross is read from the map itself.
    const center = await mapRef.current?.getCenter().catch(() => undefined);
    if (!center) return notify(t('common.error'), t('map.mapFailed'));
    setPendingCoord(center);
    setNewTitle('');
    setNewDesc('');
    setAddModalVisible(true);
  };

  const closeForm = () => { setAddModalVisible(false); setEditTarget(null); setPendingCoord(null); };

  const saveZone = async () => {
    const coord = pendingCoord;
    if (!coord || !user) return; // the server accepts only the signed-in member as the owner
    try {
      const { error } = await supabase.from('smoking_zones').insert({
        title: newTitle.trim(),
        description: newDesc || null,
        latitude: coord.latitude,
        longitude: coord.longitude,
        created_by: user.id,
      });
      if (error) {
        notify(t('common.error'), `${t('map.addFailed')}: ${errorMessage(error)}`);
        return;
      }
      setAdded(true);
      setPendingCoord(null);
      setAddModalVisible(false); // after a failure the form stays open, so nothing typed is lost
      setSelectingOnMap(false);
      forgetZones();
      if (region) fetchZones(region);
    } catch (e: any) {
      notify(t('common.error'), `${t('map.addFailed')}: ${errorMessage(e)}`);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {(mapError || autoRecordError) && <View style={[styles.header, { backgroundColor: colors.surface }]}>
        {mapError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{mapError}</Text>}
        {autoRecordError && <Text accessibilityRole="alert" style={{ color: colors.error }}>{t('map.autoRecordFailed')}: {autoRecordError}</Text>}
      </View>}
      <View style={{ flex: 1 }}>
        {region && (
          <AppMap
            ref={mapRef}
            initialRegion={region}
            onRegionChange={onRegionChangeComplete}
            onLongPress={handleLongPress}
            // The cross in the middle is the only mark while picking, so a tap brings that spot under it.
            onPress={point => {
              closeZone();
              if (selectingOnMap) mapRef.current?.centerOn(point, 300);
            }}
            myLocation={myLocation}
            picked={selectingOnMap ? null : pendingCoord && { point: pendingCoord, color: colors.warning, title: t('map.newZone'), onMove: setPendingCoord }}
            zones={pins}
            selectedZone={openZone?.id}
            onZonePress={id => {
              const zone = zones.find(z => z.id === id);
              if (!zone || selectingOnMap) return;
              setOpenZone(zone);
              mapRef.current?.centerOn(aboveSheet(zone, region.latitudeDelta), 300);
            }}
          />
        )}
        {added || selectingOnMap ? <View pointerEvents="none" style={styles.notice}><Banner tone="info" message={t(selectingOnMap ? 'map.pickHint' : 'map.added')} /></View> : null}
        {selectingOnMap && (
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 24, height: 24 }}>
              <View style={{ position: 'absolute', left: 11, top: 0, bottom: 0, width: 2, backgroundColor: colors.primary, borderRadius: 1 }} />
              <View style={{ position: 'absolute', top: 11, left: 0, right: 0, height: 2, backgroundColor: colors.primary, borderRadius: 1 }} />
            </View>
          </View>
        )}
      </View>

      {openZone ? (
        <ZoneSheet
          zone={openZone}
          away={myLocation ? distanceMeters(myLocation, openZone) : null}
          onClose={closeZone}
          // The member who added a place can change or delete it instead.
          onReport={user && openZone.created_by !== user.id ? () => setReporting(openZone) : undefined}
        />
      ) : selectingOnMap ? (
        <View pointerEvents="box-none" style={[styles.controls, styles.row]}>
          <View style={[styles.onMap, { backgroundColor: colors.surface }]}>
            <Button variant="secondary" label={t('common.cancel')} onPress={stopSelecting} />
          </View>
          <Button label={t('map.confirmCenter')} onPress={() => { void confirmCenter(); }} />
        </View>
      ) : (
        <View pointerEvents="box-none" style={styles.controls}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t('map.goToMe')}
            style={[styles.locate, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={centerOnMe}
          >
            <LocateFixed size={24} color={colors.primary} />
          </TouchableOpacity>
          <View pointerEvents="box-none" style={styles.row}>
            <View style={[styles.onMap, { backgroundColor: colors.surface }]}>
              <Button variant="secondary" icon={<List size={20} color={colors.text} />} label={t('map.list')} accessibilityLabel={t('map.viewZones')} onPress={() => setListVisible(true)} />
            </View>
            <View style={[styles.onMap, { backgroundColor: colors.surface }]}>
              <Button variant="secondary" icon={<Plus size={20} color={colors.text} />} label={t('map.add')} accessibilityLabel={t('map.addZone')} onPress={() => setLocationChoiceVisible(true)} />
            </View>
          </View>
        </View>
      )}

      {reporting ? <ZoneReportForm zone={reporting} onClose={() => setReporting(null)} /> : null}

      <Modal visible={addModalVisible} transparent animationType="fade" onRequestClose={closeForm}>
        <KeyboardAvoider style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text, marginBottom: 12 }]}>{t(editTarget ? 'map.edit' : 'map.addZone')}</Text>
            <Text style={[styles.inputLabel, { color: colors.text }]}>{t('map.zoneTitle')} {t('map.required')}</Text>
            <TextInput value={newTitle} onChangeText={setNewTitle} maxLength={100} accessibilityLabel={`${t('map.zoneTitle')} ${t('map.required')}`} style={[styles.input, { borderColor: colors.textSecondary, color: colors.text }]} placeholderTextColor={colors.textSecondary} />
            <Text style={[styles.inputLabel, { color: colors.text, marginTop: 12 }]}>{t('map.zoneDescription')}</Text>
            <TextInput value={newDesc} onChangeText={setNewDesc} maxLength={300} style={[styles.input, { borderColor: colors.textSecondary, color: colors.text }]} placeholderTextColor={colors.textSecondary} />
            <Text style={{ color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 12 }}>{t('map.publicNotice')}</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 16 }}>
              <TouchableOpacity onPress={closeForm} style={[styles.modalBtn, { borderColor: colors.border }]}>
                <Text style={{ color: colors.text }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityState={{ disabled: !newTitle.trim() }}
                disabled={!newTitle.trim()}
                onPress={() => { editTarget ? updateZone() : saveZone(); }}
                style={[styles.modalBtn, { backgroundColor: colors.primary, marginLeft: 8, opacity: newTitle.trim() ? 1 : 0.5 }]}
              > 
                <Text style={{ color: colors.onPrimary }}>{t('common.save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoider>
      </Modal>

      <Modal visible={locationChoiceVisible} transparent animationType="fade" onRequestClose={() => setLocationChoiceVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{t('map.chooseLocation')}</Text>
            <View style={{ gap: 8, marginTop: 16 }}>
              <Button label={t('map.here')} onPress={chooseUseMyLocation} />
              <Button variant="secondary" label={t('map.pickOnMap')} onPress={choosePickOnMap} />
              <Button variant="secondary" label={t('common.cancel')} onPress={() => setLocationChoiceVisible(false)} />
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
                listed.map(({ zone: z, away }) => {
                  const isMine = !!user && z.created_by === user.id;
                  return (
                    <View key={z.id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: colors.border }}>
                      {zoneNames(z, i18n.language).map((name, n) => (
                        <Text key={name} style={n ? { color: colors.textSecondary } : { color: colors.text, fontWeight: '600' }}>{name}</Text>
                      ))}
                      {away == null ? null : <Text style={{ color: colors.text }}>{t('map.away', { distance: distanceText(away) })}</Text>}
                      {zoneLines(z, t).map((line, i) => (
                        <View key={line} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          {i === 0 ? <Image source={ZONE_PINS[z.kind]} style={{ width: 18, height: 22 }} accessible={false} /> : null}
                          <Text style={{ color: colors.textSecondary, flex: 1 }}>{line}</Text>
                        </View>
                      ))}
                      <View style={{ flexDirection: 'row', marginTop: 8 }}>
                        <TouchableOpacity
                          style={[styles.modalBtn, { borderColor: colors.border }]}
                          onPress={() => {
                            setListVisible(false);
                            setSelectingOnMap(false);
                            setOpenZone(z);
                            mapRef.current?.animateToRegion({ ...aboveSheet(z, 0.01), latitudeDelta: 0.01, longitudeDelta: 0.01 }, 500);
                          }}
                        >
                          <Text style={{ color: colors.text }}>{t('map.centerHere')}</Text>
                        </TouchableOpacity>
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
                <Text style={{ color: colors.text }}>{t('common.close')}</Text>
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
  controls: { position: 'absolute', bottom: 16, left: 16, right: 16, gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Under a secondary button, which is see-through.
  onMap: { borderRadius: radius.sm },
  locate: { alignSelf: 'flex-end', width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  // Below the map's copyright line, which must stay visible.
  notice: { position: 'absolute', left: 12, right: 12, top: 40 },
  modalBackdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalContent: { width: '86%', borderRadius: 12, borderWidth: 1, padding: 16 },
  inputLabel: { fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 6 },
  modalBtn: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, borderWidth: 1 },
});
