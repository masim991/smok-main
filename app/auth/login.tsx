import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Segmented } from '@/components/ui/Segmented';
import { notify } from '@/components/ui/dialogs';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function Login() {
  const { colors } = useTheme();
  const { signIn, loading, authError } = useAuth();
  const { language, setLanguage } = useSettings();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background, padding: 24, justifyContent: 'center' },
    title: { fontSize: 28, fontWeight: '700', color: colors.text, marginBottom: 8, textAlign: 'center' },
    subtitle: { fontSize: 14, color: colors.textSecondary, marginBottom: 24, textAlign: 'center' },
    langRow: { marginBottom: 24 },
    input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, minHeight: 44, color: colors.text, marginBottom: 12 },
    button: { backgroundColor: colors.primary, padding: 14, borderRadius: 10, alignItems: 'center', marginTop: 4 },
    buttonText: { color: colors.onPrimary, fontWeight: '700' },
    link: { color: colors.primary, fontWeight: '600', textAlign: 'center', marginTop: 4, paddingVertical: 12 },
  });

  const handleLogin = async () => {
    if (!email || !password) {
      notify(t('common.error'), t('auth.missing'));
      return;
    }
    setSubmitting(true);
    const { error } = await signIn(email.trim(), password);
    setSubmitting(false);
    if (error) {
      notify(t('auth.signInFailed'), error);
      return;
    }
    router.replace({ pathname: '/(tabs)/home' } as any);
  };

  return (
    <View style={styles.container}>
      <View style={styles.langRow}>
        <Segmented
          value={language}
          options={[{ value: 'ko', label: '한국어' }, { value: 'en', label: 'English' }]}
          onChange={setLanguage}
          accessibilityLabel={t('settings.language')}
        />
      </View>
      <Text accessibilityRole="header" aria-level={1} style={styles.title}>{t('auth.signInTitle')}</Text>
      <Text style={styles.subtitle}>{t('auth.signInSubtitle')}</Text>
      {authError && <Text accessibilityRole="alert" style={{ color: colors.error, marginBottom: 12 }}>{authError}</Text>}

      <TextInput
        style={styles.input}
        accessibilityLabel={t('auth.email')}
        autoComplete="email"
        placeholder={t('auth.email')}
        placeholderTextColor={colors.textSecondary}
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        accessibilityLabel={t('auth.password')}
        autoComplete="current-password"
        placeholder={t('auth.password')}
        placeholderTextColor={colors.textSecondary}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={handleLogin} disabled={submitting || loading}>
        <Text style={styles.buttonText}>{submitting ? t('auth.signingIn') : t('auth.signIn')}</Text>
      </TouchableOpacity>

      <Link href={{ pathname: '/auth/signup' } as any} style={styles.link}>{t('auth.createAccount')}</Link>
    </View>
  );
}
