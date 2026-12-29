import React, { useState } from 'react';
import { ScrollView, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Segmented } from '@/components/ui/Segmented';
import { TextField } from '@/components/ui/TextField';
import { notify } from '@/components/ui/dialogs';
import { fontSize } from '@/components/ui/tokens';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function Signup() {
  const { colors } = useTheme();
  const { signUp, loading } = useAuth();
  const { language, setLanguage } = useSettings();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    container: { flexGrow: 1, padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, justifyContent: 'center' },
    title: { fontSize: 28, fontWeight: '700', color: colors.text, marginBottom: 8, textAlign: 'center' },
    subtitle: { fontSize: fontSize.body, color: colors.textSecondary, marginBottom: 24, textAlign: 'center' },
    langRow: { marginBottom: 24 },
    button: { backgroundColor: colors.primary, padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 4 },
    buttonText: { color: colors.onPrimary, fontSize: fontSize.bodyLarge, fontWeight: '700' },
    link: { color: colors.primary, fontSize: fontSize.bodyLarge, fontWeight: '600', textAlign: 'center', marginTop: 4, paddingVertical: 12 },
    legal: { color: colors.textSecondary, fontSize: fontSize.body, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 12 },
  });

  const handleSignup = async () => {
    if (!email || !password) {
      notify(t('common.error'), t('auth.missing'));
      return;
    }
    setSubmitting(true);
    const { error, emailSent } = await signUp(email.trim(), password, nickname.trim() || undefined);
    setSubmitting(false);
    if (error) {
      notify(t('auth.signUpFailed'), error);
      return;
    }
    if (emailSent) {
      notify(t('auth.verifyTitle'), t('auth.verifyBody'));
      router.replace({ pathname: '/auth/login' } as any);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View style={styles.langRow}>
        <Segmented
          value={language}
          options={[{ value: 'ko', label: '한국어' }, { value: 'en', label: 'English' }]}
          onChange={setLanguage}
          accessibilityLabel={t('settings.language')}
        />
      </View>
      <Text accessibilityRole="header" aria-level={1} style={styles.title}>{t('auth.signupTitle')}</Text>
      <Text style={styles.subtitle}>{t('auth.signupSubtitle')}</Text>

      <TextField
        label={t('auth.nicknamePlaceholder')}
        autoComplete="nickname"
        value={nickname}
        onChangeText={setNickname}
      />
      <TextField
        label={t('auth.email')}
        autoComplete="email"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <TextField
        label={t('auth.password')}
        autoComplete="new-password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={handleSignup} disabled={submitting || loading}>
        <Text style={styles.buttonText}>{submitting ? t('auth.creatingAccount') : t('auth.signUp')}</Text>
      </TouchableOpacity>

      <Link href={{ pathname: '/auth/login' } as any} style={styles.link}>{t('auth.signInTitle')}</Link>
      <Link href={{ pathname: '/info/[doc]', params: { doc: 'privacy' } } as any} style={styles.legal}>{t('info.privacy.title')}</Link>
    </ScrollView>
  );
}
