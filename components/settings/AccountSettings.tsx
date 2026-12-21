import React from 'react';
import { View, Text, TouchableOpacity, Alert, Platform } from 'react-native';
import { Bell, Palette } from 'lucide-react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useData } from '@/components/contexts/DataContext';
import { SettingsSection } from '@/components/settings/SettingsParts';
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
          <SettingsSection title={t('sync.title')} icon={<Bell size={20} color={colors.primary} />}>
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
                  Alert.alert(t('sync.import'), t('sync.importConfirm'), [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('sync.import'), onPress: async () => {
                      try { await importLegacyData(); Alert.alert(t('sync.imported')); }
                      catch (error) { Alert.alert(t('common.error'), String(error)); }
                    } },
                  ]);
                }}>
                  <Text style={styles.themeButtonText}>{t('sync.import')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </SettingsSection>
        )}
        <SettingsSection
          title={t('settings.profile')}
          icon={<Palette size={20} color={colors.primary} />}
        >
          <View style={styles.settingCard}>
            <View style={styles.settingRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.settingLabel}>{t('settings.nickname')}</Text>
                <Text style={styles.settingDescription}>{t('settings.nicknameDesc')}</Text>
              </View>
              <TouchableOpacity
                style={[styles.themeButton, { backgroundColor: colors.primary }]}
                onPress={() => {
                  Alert.prompt(
                    t('settings.nicknamePromptTitle'),
                    '',
                    [
                      { text: t('common.cancel'), style: 'cancel' },
                      {
                        text: t('common.save'),
                        onPress: async (value?: string) => {
                          if (typeof value === 'string') {
                            const { error } = await updateNickname(value.trim());
                            if (error) {
                              Alert.alert(t('common.error'), error);
                            }
                          }
                        },
                      },
                    ],
                    'plain-text',
                    user?.nickname || ''
                  );
                }}
              >
                <Text style={styles.themeButtonText}>{user?.nickname || '-'}</Text>
              </TouchableOpacity>
            </View>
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
          icon={<Palette size={20} color={colors.primary} />}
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
                  Alert.alert(
                    t('settings.deleteWarnTitle'),
                    message,
                    [
                      { text: t('settings.deleteConfirmNo'), style: 'cancel' },
                      {
                        text: t('settings.deleteConfirmYes'),
                        style: 'destructive',
                        onPress: async () => {
                          const res = await deleteAccount();
                          if (res.error) {
                            Alert.alert(t('common.error'), res.error);
                          } else {
                            Alert.alert(t('settings.deleted'));
                          }
                        },
                      },
                    ]
                  );
                }}
              >
                <Text style={[styles.themeButtonText, { color: colors.onStatus }]}>{t('settings.deleteAccount')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </SettingsSection>
  );
}
