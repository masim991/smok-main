import React from 'react';
import { View, Text, Platform, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { SettingsSection } from '@/components/settings/SettingsParts';
import { Banner } from '@/components/ui/Banner';
import { Segmented } from '@/components/ui/Segmented';
import { Stepper } from '@/components/ui/Stepper';
import type { DetectionMode } from '@/lib/detectionCandidates';
import type { SettingsStyles } from '@/components/settings/settingsStyles';

// Stay alerts and what happens to a detected stay.
export function DetectionSettings({ styles }: { styles: SettingsStyles }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const {
    detectionMode,
    setDetectionMode,
    stayMinutes,
    setStayMinutes,
    stayNotificationMode,
    setStayNotificationMode,
  } = useSettings();
  return (
    <>
        {/* 흡연 구역 체류 설정 */}
        <SettingsSection
          title={t('settings.geofence.dwellTitle')}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>{t('settings.geofence.dwell.minutesLabel')}</Text>
                <Text style={styles.settingDescription}>{t('settings.geofence.dwell.minutesDesc')}</Text>
              </View>
              <Stepper
                label={t('settings.geofence.dwell.minutesLabel')}
                value={stayMinutes || 2}
                min={1}
                max={60}
                valueText={t('settings.geofence.dwell.minutesValue', { count: stayMinutes || 2 })}
                onChange={(n) => { void setStayMinutes(n); }}
              />
            </View>
          </View>
          <View style={styles.settingCard}>
            <Text style={styles.settingLabel}>{t('settings.geofence.dwell.notifModeLabel')}</Text>
            <Segmented
              value={stayNotificationMode}
              options={[{ value: 'once', label: t('settings.geofence.dwell.once') }, { value: 'every_block', label: t('settings.geofence.dwell.everyBlock', { count: stayMinutes || 2 }) }]}
              onChange={setStayNotificationMode}
              accessibilityLabel={t('settings.geofence.dwell.notifModeLabel')}
            />
          </View>
        </SettingsSection>

        {/* 흡연 구역 자동 기록 */}
        <SettingsSection
          title={t('settings.detection.title')}
        >
          {Platform.OS === 'web' ? <Banner tone="info" message={t('place.stayWebOnly')} /> : null}
          <View style={styles.settingCard} accessibilityRole="radiogroup" accessibilityLabel={t('settings.detection.title')}>
            {(['off', 'confirm', 'auto'] as DetectionMode[]).map(mode => {
              const checked = detectionMode === mode;
              const disabled = Platform.OS === 'web';
              return (
                <Pressable
                  key={mode}
                  accessibilityRole="radio"
                  accessibilityLabel={t(`settings.detection.${mode}`)}
                  accessibilityHint={t(`settings.detection.${mode}Desc`)}
                  accessibilityState={{ checked, disabled }}
                  aria-checked={checked}
                  aria-disabled={disabled}
                  disabled={disabled}
                  onPress={() => setDetectionMode(mode)}
                  style={state => [styles.radioRow, disabled && { opacity: 0.5 }, (state as { focused?: boolean }).focused && styles.radioFocus]}
                >
                  <View style={[styles.radioOuter, { borderColor: checked ? colors.primary : colors.textSecondary }]}>
                    {checked ? <View style={[styles.radioDot, { backgroundColor: colors.primary }]} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.settingLabel, checked && { fontWeight: '700' }]}>{t(`settings.detection.${mode}`)}</Text>
                    <Text style={styles.settingDescription}>{t(`settings.detection.${mode}Desc`)}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </SettingsSection>
    </>
  );
}
