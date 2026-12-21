import React from 'react';
import { View, Text, TouchableOpacity, Alert, Switch, Platform, Pressable } from 'react-native';
import { Bell, Target as TargetIcon, Map as MapIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useData } from '@/components/contexts/DataContext';
import { notificationService } from '@/components/services/notifications/LocalNotifications';
import { startWearableDetection, stopWearableDetection } from '@/components/services/detection/WearableDetection';
import { startAudioDetection, stopAudioDetection } from '@/components/services/detection/AudioDetection';
import { SettingsSection } from '@/components/settings/SettingsParts';
import { Banner } from '@/components/ui/Banner';
import { Stepper } from '@/components/ui/Stepper';
import type { DetectionMode } from '@/lib/detectionCandidates';
import type { SettingsStyles } from '@/components/settings/settingsStyles';

// Stay dwell, detected-stay handling, wearable and audio detection. Moved verbatim from the settings screen.
export function DetectionSettings({ styles }: { styles: SettingsStyles }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const {
    detectionMode,
    setDetectionMode,
    wearableDetectionEnabled,
    setWearableDetectionEnabled,
    audioDetectionEnabled,
    setAudioDetectionEnabled,
    stayMinutes,
    setStayMinutes,
    stayNotificationMode,
    setStayNotificationMode,
  } = useSettings();
  const { addEntry } = useData();
  return (
    <>
        {/* 흡연 구역 체류 설정 */}
        <SettingsSection
          title={t('settings.geofence.dwellTitle') || '흡연 구역 체류 설정'}
          icon={<MapIcon size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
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
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.geofence.dwell.notifModeLabel')}</Text>
                <Text style={styles.settingDescription}>{t('settings.geofence.desc')}</Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <TouchableOpacity
                style={[styles.notificationTypeButton, { borderColor: colors.border, backgroundColor: stayNotificationMode === 'once' ? colors.primary : colors.background, flex: 1 }]}
                onPress={() => setStayNotificationMode('once')}
              >
                <Text style={[styles.notificationTypeText, { color: stayNotificationMode === 'once' ? colors.onPrimary : colors.text }]}>{t('settings.geofence.dwell.once')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.notificationTypeButton, { borderColor: colors.border, backgroundColor: stayNotificationMode === 'every_block' ? colors.primary : colors.background, flex: 1 }]}
                onPress={() => setStayNotificationMode('every_block')}
              >
                <Text style={[styles.notificationTypeText, { color: stayNotificationMode === 'every_block' ? colors.onPrimary : colors.text }]}>{t('settings.geofence.dwell.everyBlock')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SettingsSection>

        {/* 흡연 구역 자동 기록 */}
        <SettingsSection
          title={t('settings.geofence.title') || '흡연 구역 자동 기록'}
          icon={<MapIcon size={20} color={colors.primary} />}
        >
          {Platform.OS === 'web' ? <Banner tone="info" message={t('place.stayWebOnly')} /> : null}
          <View style={styles.settingCard} accessibilityRole="radiogroup" accessibilityLabel={t('settings.detection.title')}>
            <Text style={styles.settingLabel}>{t('settings.detection.title')}</Text>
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
                  <View style={[styles.radioOuter, { borderColor: checked ? colors.primary : colors.border }]}>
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

        {/* 웨어러블 감지 */}
        <SettingsSection
          title={t('settings.wearable.title') || '웨어러블 감지'}
          icon={<TargetIcon size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.wearable.enable') || '웨어러블로 감지(SpO2 + 움직임)'}</Text>
                <Text style={styles.settingDescription}>
                  {t('settings.wearable.desc') || '산소포화도와 움직임 패턴을 비교해 흡연 가능성을 추정합니다.'}
                </Text>
              </View>
              <Switch
                value={wearableDetectionEnabled}
                onValueChange={async (v) => {
                  await setWearableDetectionEnabled(v);
                  if (v) {
                    const ok = await startWearableDetection(async () => {
                      try {
                        await addEntry(1, '[#wearable] motion+SpO2');
                        await notificationService.scheduleEncouragementNotification('', 0);
                      } catch {}
                    });
                    if (!ok) {
                      Alert.alert(t('common.error'), t('settings.wearable.unavailable') || '웨어러블 센서를 사용할 수 없습니다.');
                      await setWearableDetectionEnabled(false);
                    }
                  } else {
                    await stopWearableDetection();
                  }
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </SettingsSection>

        {/* 오디오 감지 */}
        <SettingsSection
          title={t('settings.audio.title') || '오디오 감지'}
          icon={<Bell size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.audio.enable') || '라이터/흡연 소리 감지'}</Text>
                <Text style={styles.settingDescription}>
                  {t('settings.audio.desc') || '웨어러블이 없을 때 라이터/들이마시는 소리를 감지해 경고 및 자동 기록을 수행합니다.'}
                </Text>
              </View>
              <Switch
                value={audioDetectionEnabled}
                onValueChange={async (v) => {
                  await setAudioDetectionEnabled(v);
                  if (v) {
                    const ok = await startAudioDetection(async () => {
                      try {
                        await addEntry(1, '[#audio] lighter/smoke sound');
                        await notificationService.scheduleEncouragementNotification('', 0);
                      } catch {}
                    });
                    if (!ok) {
                      Alert.alert(t('common.error'), t('settings.audio.unavailable') || '오디오 감지를 사용할 수 없습니다.');
                      await setAudioDetectionEnabled(false);
                    }
                  } else {
                    await stopAudioDetection();
                  }
                }}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </SettingsSection>
    </>
  );
}
