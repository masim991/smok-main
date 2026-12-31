import React, { useEffect, useState } from 'react';
import { Platform, View, Text, TextInput } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { useSyncNow } from '@/components/SyncBanner';
import { SettingsSection } from '@/components/settings/SettingsParts';
import { Button } from '@/components/ui/Button';
import { confirmAction, notify } from '@/components/ui/dialogs';
import { entriesCsv } from '@/lib/exportCsv';
import { errorMessage } from '@/lib/errorMessage';
import type { SettingsStyles } from '@/components/settings/settingsStyles';

// Sync problems and data from before sign-in; nothing when there is neither.
export function SyncSection({ styles }: { styles: SettingsStyles }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { syncError, legacyDataAvailable, importLegacyData } = useData();
  const syncNow = useSyncNow();
  if (!syncError && !legacyDataAvailable) return null;
  return (
          <SettingsSection title={t('sync.title')}>
            {syncError && (
              <View style={styles.settingCard}>
                <Text accessibilityRole="alert" style={styles.settingDescription}>{t('sync.problem')} {syncError}</Text>
                <Button label={t('sync.retry')} variant="secondary" onPress={() => { void syncNow(); }} />
              </View>
            )}
            {legacyDataAvailable && user && (
              <View style={styles.settingCard}>
                <Text style={styles.settingDescription}>{t('sync.legacy')}</Text>
                <Button label={t('sync.import')} variant="secondary" onPress={() => {
                  confirmAction({
                    title: t('sync.import'),
                    message: t('sync.importConfirm'),
                    confirmLabel: t('sync.import'),
                    cancelLabel: t('common.cancel'),
                    onConfirm: async () => {
                      try { await importLegacyData(); notify(t('sync.imported')); }
                      catch (error) { notify(t('common.error'), String(error)); }
                    },
                  });
                }} />
              </View>
            )}
          </SettingsSection>
  );
}

export function ProfileSection({ styles }: { styles: SettingsStyles }) {
  const { t } = useTranslation();
  const { user, updateNickname } = useAuth();
  return (
        <SettingsSection
          title={t('settings.profile')}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>{t('settings.nickname')}</Text>
                <Text style={styles.settingDescription}>{t('settings.nicknameDesc')}</Text>
              </View>
            </View>
            <NicknameField styles={styles} current={user?.nickname || ''} save={updateNickname} />
          </View>
        </SettingsSection>
  );
}

const exportFile = () => new File(Paths.cache, 'smok-logs.csv');

// Sign-out and account deletion. Moved verbatim from the settings screen with the sign-out handler.
export function AccountSection({ styles }: { styles: SettingsStyles }) {
  const { t } = useTranslation();
  const { deleteAccount, signOut } = useAuth();
  const { entries, getActiveGoals } = useData();

  const exportLogs = async () => {
    try {
      const file = exportFile();
      file.create({ overwrite: true });
      file.write(entriesCsv(entries, t('settings.exportHeader', { returnObjects: true }) as string[]));
      await shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
    } catch (e) {
      notify(t('common.error'), errorMessage(e));
    }
  };

  const handleSignOut = () => confirmAction({
    title: t('dashboard.signOut'),
    message: t('settings.signOutConfirm'),
    confirmLabel: t('dashboard.signOut'),
    cancelLabel: t('common.cancel'),
    onConfirm: async () => {
      try {
        await signOut();
        router.replace({ pathname: '/auth/login' } as any);
      } catch (e) {
        notify(t('common.error'), errorMessage(e));
      }
    },
  });
  return (
        <SettingsSection
          title={t('settings.account')}
        >
          {Platform.OS === 'web' ? null : (
            <View style={styles.settingCard}>
              <View style={styles.settingRow}>
                <View style={styles.settingText}>
                  <Text style={styles.settingDescription}>{t('settings.exportDesc')}</Text>
                </View>
                <Button label={t('settings.export')} variant="secondary" disabled={entries.length === 0} onPress={() => { void exportLogs(); }} />
              </View>
            </View>
          )}
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingText}>
                <Text style={styles.settingDescription}>{t('settings.signOutDesc')}</Text>
              </View>
              <Button label={t('dashboard.signOut')} variant="secondary" onPress={handleSignOut} />
            </View>
          </View>
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={styles.settingText}>
                <Text style={styles.settingDescription}>{t('settings.deleteAccountDesc')}</Text>
              </View>
              <Button
                label={t('settings.deleteAccount')}
                variant="danger"
                onPress={() => {
                  const activeCount = getActiveGoals().length;
                  const message = activeCount > 0
                    ? t('settings.deleteWarnBodyActive', { count: activeCount })
                    : t('settings.deleteWarnBody');
                  confirmAction({
                    title: t('settings.deleteWarnTitle'),
                    message,
                    confirmLabel: t('settings.deleteConfirmYes'),
                    cancelLabel: t('settings.deleteConfirmNo'),
                    destructive: true,
                    onConfirm: async () => {
                      const res = await deleteAccount();
                      if (Platform.OS !== 'web') try { if (exportFile().exists) exportFile().delete(); } catch (e) { console.warn('[export] file not removed', e); }
                      if (res.error) notify(t('common.error'), res.error);
                      else notify(t('settings.deleted'));
                    },
                  });
                }}
              />
            </View>
          </View>
        </SettingsSection>
  );
}

// Inline nickname editor; replaces the iOS-only Alert.prompt so Android and web can edit it too.
function NicknameField({ styles, current, save }: {
  styles: SettingsStyles
  current: string
  save: (nickname: string) => Promise<{ error?: string | null }>
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [draft, setDraft] = useState(current);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'saved' | 'error' | null>(null);
  const [errorText, setErrorText] = useState('');
  useEffect(() => { setDraft(current); }, [current]);
  const value = draft.trim();
  const submit = async () => {
    if (!value || value === current || saving) return;
    setSaving(true);
    setStatus(null);
    try {
      const { error } = await save(value);
      if (error) { setErrorText(error); setStatus('error'); }
      else setStatus('saved');
    } catch (e) {
      setErrorText(String(e));
      setStatus('error');
    } finally {
      setSaving(false);
    }
  };
  return (
    <View style={{ gap: 8 }}>
      <TextInput
        value={draft}
        onChangeText={(text) => { setDraft(text); setStatus(null); }}
        onSubmitEditing={() => { void submit(); }}
        accessibilityLabel={t('settings.nickname')}
        placeholder={t('settings.nickname')}
        placeholderTextColor={colors.placeholder}
        maxLength={30}
        autoCapitalize="none"
        returnKeyType="done"
        style={[styles.nicknameInput, { color: colors.text, borderColor: colors.control, backgroundColor: colors.surface }]}
      />
      <Button
        label={t('common.save')}
        onPress={() => { void submit(); }}
        disabled={!value || value === current}
        loading={saving}
      />
      {status === 'saved' ? (
        <Text accessibilityLiveRegion="polite" style={styles.settingDescription}>{t('settings.nicknameSaved')}</Text>
      ) : null}
      {status === 'error' ? (
        <Text accessibilityRole="alert" style={[styles.settingDescription, { color: colors.error }]}>{t('common.error')}: {errorText}</Text>
      ) : null}
    </View>
  );
}
