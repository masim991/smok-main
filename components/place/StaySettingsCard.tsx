import React, { useEffect, useRef, useState } from 'react';
import { Linking, View, Text, StyleSheet, Switch, TextInput } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import StayMap from '@/components/StayMap';
import type { StayMapHandle } from '@/components/StayMap.types';
import { regionAround } from '@/components/map/mapGeometry';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { notify } from '@/components/ui/dialogs';
import { Segmented } from '@/components/ui/Segmented';
import { Stepper } from '@/components/ui/Stepper';
import { bodyLine, fontSize, space } from '@/components/ui/tokens';
import { useLocationStay } from '@/contexts/LocationStayContext';
import { useSettings } from '@/contexts/SettingsContext';

export function StaySettingsCard() {
  const { colors, theme } = useTheme();
  const { t } = useTranslation();
  const { settings: staySettings, setSettings: setStaySettings, enabled: stayEnabled, toggleEnabled, setFromCurrentLocation, runtime, permissions } = useLocationStay();
  const { stayMinutes, setStayMinutes, stayNotificationMode, setStayNotificationMode } = useSettings();
  // What is being typed; the saved distance changes only when it is a usable number.
  const [radiusText, setRadiusText] = useState<string | null>(null);
  const mapRef = useRef<StayMapHandle | null>(null);
  // A tap on the map only proposes a place: moving it restarts the time spent, and a stray tap is easy.
  const [proposed, setProposed] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [placed, setPlaced] = useState(false);
  useEffect(() => {
    if (!placed) return;
    const id = setTimeout(() => setPlaced(false), 5000);
    return () => clearTimeout(id);
  }, [placed]);

  // Permission is asked only from the button or the enable switch, never on mount.
  const handleSetFromCurrentLocation = async () => {
    setPlaced(false);
    setLocating(true);
    const point = await setFromCurrentLocation();
    setLocating(false);
    if (!point) return notify(t('dashboardStay.noPositionTitle'), t('dashboardStay.noPositionBody'));
    setProposed(null);
    setPlaced(true);
    mapRef.current?.animateToRegion(regionAround(point, staySettings.radius), 500);
  };

  const handleToggle = async (on: boolean) => {
    const isOn = await toggleEnabled(on);
    // Alerts need a target; pick the current spot when none was chosen yet.
    if (isOn && (staySettings.latitude == null || staySettings.longitude == null)) await handleSetFromCurrentLocation();
  };

  const minutes = Math.floor((runtime.elapsedMs || 0) / 60000);

  const styles = StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 16 },
    sectionTitle: { fontSize: fontSize.heading, fontWeight: '700', color: colors.text, marginBottom: 8 },
    inputRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
    input: { flex: 1, borderWidth: 1, borderColor: colors.control, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, color: colors.text, fontSize: fontSize.bodyLarge, backgroundColor: colors.surface },
    unit: { alignSelf: 'center', color: colors.text, fontSize: 16 },
    body: { color: colors.textSecondary, fontSize: fontSize.body, lineHeight: bodyLine },
    // The stepper drops under the text when both no longer fit.
    when: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: space.md, marginTop: space.lg },
    whenText: { flexGrow: 1, flexShrink: 1, flexBasis: 140 },
    whenLabel: { fontSize: fontSize.bodyLarge, fontWeight: '500', color: colors.text },
    map: { width: '100%', height: 220, borderRadius: 12, overflow: 'hidden', marginTop: 8 },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  });

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>{t('dashboardStay.sectionTitle')}</Text>
      <View style={styles.rowBetween}>
        <Text style={styles.body}>{t('dashboardStay.featureLabel')}</Text>
        <Switch trackColor={{ false: colors.control, true: colors.primary }} thumbColor="#FFFFFF" accessibilityLabel={t('dashboardStay.featureLabel')} value={stayEnabled} onValueChange={(v) => { void handleToggle(v); }} />
      </View>
      {stayEnabled && permissions.locationGranted && !permissions.backgroundLocationGranted ? (
        <View style={{ marginTop: 8 }}>
          <Banner tone="warning" message={t('dashboardStay.backgroundOff')} actions={[{ label: t('common.openPhoneSettings'), variant: 'secondary', onPress: () => { void Linking.openSettings(); } }]} />
        </View>
      ) : null}
      <Text style={[styles.body, { marginTop: 8 }]}>{t('dashboardStay.targetAutoLabel')}</Text>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          accessibilityLabel={t('dashboardStay.radiusPlaceholder')}
          placeholder={t('dashboardStay.radiusPlaceholder')}
          placeholderTextColor={colors.placeholder}
          keyboardType="numeric"
          value={radiusText ?? String(staySettings.radius ?? 50)}
          onChangeText={(txt) => {
            setRadiusText(txt);
            const v = parseInt(txt, 10);
            if (v >= 5) void setStaySettings({ radius: v });
          }}
          onBlur={() => setRadiusText(null)}
        />
        <Text style={styles.unit} accessible={false}>m</Text>
      </View>
      <View style={styles.when}>
        <View style={styles.whenText}>
          <Text style={styles.whenLabel}>{t('settings.geofence.dwell.minutesLabel')}</Text>
          <Text style={styles.body}>{t('settings.geofence.dwell.minutesDesc')}</Text>
        </View>
        <Stepper
          label={t('settings.geofence.dwell.minutesLabel')}
          value={stayMinutes || 2}
          min={1}
          max={60}
          valueText={t('settings.geofence.dwell.minutesValue', { count: stayMinutes || 2 })}
          onChange={n => { void setStayMinutes(n); }}
        />
      </View>
      <Text style={[styles.whenLabel, { marginTop: space.lg, marginBottom: space.sm }]}>{t('settings.geofence.dwell.notifModeLabel')}</Text>
      <Segmented
        value={stayNotificationMode}
        options={[{ value: 'once', label: t('settings.geofence.dwell.once') }, { value: 'every_block', label: t('settings.geofence.dwell.everyBlock', { count: stayMinutes || 2 }) }]}
        onChange={setStayNotificationMode}
        accessibilityLabel={t('settings.geofence.dwell.notifModeLabel')}
      />
      <View style={{ marginTop: 8 }}>
        <Button label={t('dashboardStay.setFromCurrent')} variant="secondary" loading={locating} onPress={() => { void handleSetFromCurrentLocation(); }} />
      </View>
      {placed ? <View style={{ marginTop: 8 }}><Banner tone="info" message={t('dashboardStay.placed')} /></View> : null}
      <View style={styles.map}>
        <StayMap
          ref={mapRef}
          latitude={(proposed ?? staySettings).latitude}
          longitude={(proposed ?? staySettings).longitude}
          radius={staySettings.radius}
          color={colors.primary}
          theme={theme}
          webMessage={t('dashboardStay.mapNativeOnly')}
          onSelect={(latitude, longitude) => { setPlaced(false); setProposed({ latitude, longitude }); }}
        />
      </View>
      {proposed ? (
        <View style={{ marginTop: 8 }}>
          <Banner
            tone="warning"
            message={t('dashboardStay.moveAsk')}
            actions={[
              { label: t('dashboardStay.move'), onPress: () => { void setStaySettings(proposed); setProposed(null); setPlaced(true); } },
              { label: t('common.cancel'), variant: 'secondary', onPress: () => setProposed(null) },
            ]}
          />
        </View>
      ) : null}
      {stayEnabled || staySettings.latitude == null ? <View style={{ marginTop: 12 }}>
        <Text style={styles.body}>
          {staySettings.latitude == null ? t('dashboardStay.noPlace') : <>{t('dashboardStay.statusPrefix')}: {runtime.inside ? t('dashboardStay.statusInside') : t('dashboardStay.statusOutside')} · {t('dashboardStay.statusElapsed')}: {minutes >= 60 ? `${Math.floor(minutes / 60)}${t('dashboardStay.statusHours')} ` : ''}{minutes % 60}{t('dashboardStay.statusMinutes')} · {runtime.hasNotifiedForCurrentStay ? t('dashboardStay.statusNotifiedYes') : t('dashboardStay.statusNotifiedNo')}</>}
        </Text>
      </View> : null}
    </View>
  );
}
