import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Alert, Platform } from 'react-native';
import { LogOut, RefreshCw, User } from 'lucide-react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { SettingsSection } from '@/components/settings/SettingsParts';
import { Button } from '@/components/ui/Button';
import { confirmAction, notify } from '@/components/ui/dialogs';
import type { SettingsStyles } from '@/components/settings/settingsStyles';

// Sync status and profile. Moved verbatim from the settings screen.
export function SyncProfileSections({ styles }: { styles: SettingsStyles }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { user, updateNickname } = useAuth();
  const { syncError, retrySync, legacyDataAvailable, importLegacyData } = useData();
  return (
    <>
        {(syncError || legacyDataAvailable) && (
          <SettingsSection title={t('sync.title')} icon={<RefreshCw size={20} color={colors.primary} />}>
            {syncError && (
              <View style={styles.settingCard}>
                <Text accessibilityRole="alert" style={styles.settingDescription}>{t('sync.problem')} {syncError}</Text>
                <TouchableOpacity style={[styles.themeButton, { backgroundColor: colors.primary }]} onPress={() => { void retrySync(); }}>
                  <Text style={styles.themeButtonText}>{t('sync.retry')}</Text>
                </TouchableOpacity>
              </View>
            )}
            {legacyDataAvailable && user && (
              <View style={styles.settingCard}>
                <Text style={styles.settingDescription}>{t('sync.legacy')}</Text>
                <TouchableOpacity style={[styles.themeButton, { backgroundColor: colors.primary }]} onPress={() => {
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
                }}>
                  <Text style={styles.themeButtonText}>{t('sync.import')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </SettingsSection>
        )}
        <SettingsSection
          title={t('settings.profile')}
          icon={<User size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.nickname')}</Text>
                <Text style={styles.settingDescription}>{t('settings.nicknameDesc')}</Text>
              </View>
            </View>
            <NicknameField styles={styles} current={user?.nickname || ''} save={updateNickname} />
          </View>
        </SettingsSection>
    </>
  );
}

// Sign-out and account deletion. Moved verbatim from the settings screen with the sign-out handler.
export function AccountSection({ styles }: { styles: SettingsStyles }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { deleteAccount, signOut } = useAuth();
  const { getActiveGoals } = useData();

  const handleSignOut = () => {
    const doSignOut = async () => {
      try {
        await signOut();
        router.replace({ pathname: '/auth/login' } as any);
      } catch (e: any) {
        const message = e?.message ?? String(e);
        if (Platform.OS === 'web') window.alert(`${t('common.error')}: ${message}`);
        else Alert.alert(t('common.error'), message);
      }
    };
    // Alert is a no-op on react-native-web, so web uses the browser dialogs.
    if (Platform.OS === 'web') {
      if (window.confirm(t('settings.signOutConfirm'))) doSignOut();
      return;
    }
    Alert.alert(t('dashboard.signOut'), t('settings.signOutConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('dashboard.signOut'), onPress: doSignOut },
    ]);
  };
  return (
        <SettingsSection
          title={t('settings.account')}
          icon={<LogOut size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('dashboard.signOut')}</Text>
                <Text style={styles.settingDescription}>{t('settings.signOutDesc')}</Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border, minHeight: 44 }]}
                onPress={handleSignOut}
                accessibilityRole="button"
                accessibilityLabel={t('dashboard.signOut')}
              >
                <Text style={[styles.themeButtonText, { color: colors.text }]}>{t('dashboard.signOut')}</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.deleteAccount')}</Text>
                <Text style={styles.settingDescription}>{t('settings.deleteAccountDesc')}</Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: colors.error }]}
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
                      if (res.error) notify(t('common.error'), res.error);
                      else notify(t('settings.deleted'));
                    },
                  });
                }}
              >
                <Text style={[styles.themeButtonText, { color: colors.onStatus }]}>{t('settings.deleteAccount')}</Text>
              </TouchableOpacity>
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
    <View style={{ marginTop: 12, gap: 8 }}>
      <TextInput
        value={draft}
        onChangeText={(text) => { setDraft(text); setStatus(null); }}
        onSubmitEditing={() => { void submit(); }}
        accessibilityLabel={t('settings.nickname')}
        placeholder={t('settings.nickname')}
        placeholderTextColor={colors.textSecondary}
        maxLength={30}
        autoCapitalize="none"
        returnKeyType="done"
        style={[styles.nicknameInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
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
