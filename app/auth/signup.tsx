import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Segmented } from '@/components/ui/Segmented';
import { notify } from '@/components/ui/dialogs';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/contexts/SettingsContext';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function Signup() {
  const { colors } = useTheme();
  const { signUp, loading } = useAuth();
  const { language, setLanguage } = useSettings();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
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
    legal: { color: colors.textSecondary, fontSize: 14, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 12 },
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
    <View style={styles.container}>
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

      <TextInput
        style={styles.input}
        accessibilityLabel={t('auth.nicknamePlaceholder')}
        autoComplete="nickname"
        placeholder={t('auth.nicknamePlaceholder')}
        placeholderTextColor={colors.textSecondary}
        value={nickname}
        onChangeText={setNickname}
      />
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
        autoComplete="new-password"
        placeholder={t('auth.password')}
        placeholderTextColor={colors.textSecondary}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <TouchableOpacity accessibilityRole="button" style={styles.button} onPress={handleSignup} disabled={submitting || loading}>
        <Text style={styles.buttonText}>{submitting ? t('auth.creatingAccount') : t('auth.signUp')}</Text>
      </TouchableOpacity>

      <Link href={{ pathname: '/auth/login' } as any} style={styles.link}>{t('auth.signInTitle')}</Link>
      <Link href={{ pathname: '/info/[doc]', params: { doc: 'privacy' } } as any} style={styles.legal}>{t('info.privacy.title')}</Link>
    </View>
  );
}
