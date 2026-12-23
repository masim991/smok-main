import React, { useRef, useState } from 'react';
import { Linking, View, Text, StyleSheet, TouchableOpacity, Switch, TextInput } from 'react-native';
import { useTheme } from '@/contexts/ThemeContext';
import { useTranslation } from 'react-i18next';
import StayMap from '@/components/StayMap';
import type { StayMapHandle } from '@/components/StayMap.types';
import { regionAround } from '@/components/map/mapGeometry';
import { Banner } from '@/components/ui/Banner';
import { notify } from '@/components/ui/dialogs';
import { useLocationStay } from '@/contexts/LocationStayContext';

export function StaySettingsCard() {
  const { colors, theme } = useTheme();
  const { t } = useTranslation();
  const { settings: staySettings, setSettings: setStaySettings, enabled: stayEnabled, toggleEnabled, setFromCurrentLocation, runtime, permissions } = useLocationStay();
  // What is being typed; the saved distance changes only when it is a usable number.
  const [radiusText, setRadiusText] = useState<string | null>(null);
  const mapRef = useRef<StayMapHandle | null>(null);

  // Permission is asked only from the button or the enable switch, never on mount.
  const handleSetFromCurrentLocation = async () => {
    const point = await setFromCurrentLocation();
    if (!point) notify(t('dashboardStay.noPositionTitle'), t('dashboardStay.noPositionBody'));
    else mapRef.current?.animateToRegion(regionAround(point, staySettings.radius), 500);
  };

  const handleToggle = async (on: boolean) => {
    const isOn = await toggleEnabled(on);
    // Alerts need a target; pick the current spot when none was chosen yet.
    if (isOn && (staySettings.latitude == null || staySettings.longitude == null)) await handleSetFromCurrentLocation();
  };

  const styles = StyleSheet.create({
    card: { backgroundColor: colors.surface, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: colors.border, marginBottom: 16 },
    sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginBottom: 8 },
    inputRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
    input: { flex: 1, borderWidth: 1, borderColor: colors.textSecondary, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, color: colors.text, backgroundColor: colors.background },
    label: { color: colors.textSecondary, fontSize: 12, marginTop: 8 },
    map: { width: '100%', height: 220, borderRadius: 12, overflow: 'hidden', marginTop: 8 },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  });

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>{t('dashboardStay.sectionTitle')}</Text>
      <View style={styles.rowBetween}>
        <Text style={{ color: colors.textSecondary }}>{t('dashboardStay.featureLabel')}</Text>
        <Switch trackColor={{ false: colors.textSecondary, true: colors.primary }} thumbColor="#FFFFFF" accessibilityLabel={t('dashboardStay.featureLabel')} value={stayEnabled} onValueChange={(v) => { void handleToggle(v); }} />
      </View>
      {stayEnabled && permissions.locationGranted && !permissions.backgroundLocationGranted ? (
        <View style={{ marginTop: 8 }}>
          <Banner tone="warning" message={t('dashboardStay.backgroundOff')} actions={[{ label: t('common.openPhoneSettings'), variant: 'secondary', onPress: () => { void Linking.openSettings(); } }]} />
        </View>
      ) : null}
      <Text style={styles.label}>{t('dashboardStay.targetAutoLabel')}</Text>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder={t('dashboardStay.radiusPlaceholder')}
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
          value={radiusText ?? String(staySettings.radius ?? 50)}
          onChangeText={(txt) => {
            setRadiusText(txt);
            const v = parseInt(txt, 10);
            if (v >= 5) void setStaySettings({ radius: v });
          }}
          onBlur={() => setRadiusText(null)}
        />
      </View>
      <Text style={{ color: colors.textSecondary, marginTop: 6 }}>{t('dashboardStay.timeHint')}</Text>
      <View style={{ marginTop: 8 }}>
        <TouchableOpacity onPress={handleSetFromCurrentLocation} style={{ alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>{t('dashboardStay.setFromCurrent')}</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.map}>
        <StayMap
          ref={mapRef}
          latitude={staySettings.latitude}
          longitude={staySettings.longitude}
          radius={staySettings.radius}
          color={colors.primary}
          theme={theme}
          webMessage={t('dashboardStay.mapNativeOnly')}
          onSelect={(latitude, longitude) => setStaySettings({ latitude, longitude })}
        />
      </View>
      <View style={{ marginTop: 12 }}>
        <Text style={{ color: colors.textSecondary }}>
          {staySettings.latitude == null ? t('dashboardStay.noPlace') : <>{t('dashboardStay.statusPrefix')}: {runtime.inside ? t('dashboardStay.statusInside') : t('dashboardStay.statusOutside')} · {t('dashboardStay.statusElapsed')}: {Math.floor((runtime.elapsedMs || 0) / 60000)}{t('dashboardStay.statusMinutes')} · {runtime.hasNotifiedForCurrentStay ? t('dashboardStay.statusNotifiedYes') : t('dashboardStay.statusNotifiedNo')}</>}
        </Text>
      </View>
    </View>
  );
}
