import React, { useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { Link, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { notify } from '@/components/ui/dialogs';
import { fontSize } from '@/components/ui/tokens';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

export default function ResetPassword() {
  const { colors } = useTheme();
  const { sendResetCode, resetPassword } = useAuth();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [busy, setBusy] = useState(false);

  const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    container: { flexGrow: 1, padding: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, justifyContent: 'center' },
    title: { fontSize: 28, fontWeight: '700', color: colors.text, marginBottom: 8, textAlign: 'center' },
    subtitle: { fontSize: fontSize.body, color: colors.textSecondary, marginBottom: 24, textAlign: 'center' },
    link: { color: colors.primary, fontSize: fontSize.bodyLarge, fontWeight: '600', textAlign: 'center', marginTop: 4, paddingVertical: 12 },
  });

  const send = async () => {
    if (!email.trim()) return notify(t('common.error'), t('auth.emailMissing'));
    setBusy(true);
    const { error } = await sendResetCode(email.trim());
    setBusy(false);
    if (error) return notify(t('auth.sendFailed'), error);
    setStep('code');
  };

  const save = async () => {
    if (!password || (step === 'code' && !code.trim())) return notify(t('common.error'), t('auth.resetMissing'));
    setBusy(true);
    const { error, signedIn } = await resetPassword(email.trim(), step === 'code' ? code.trim() : null, password);
    setBusy(false);
    if (signedIn) setStep('password'); // the code works only once
    if (error) return notify(t('auth.resetFailed'), error);
    notify(t('auth.resetDone'), t('auth.resetDoneBody'));
    router.replace({ pathname: '/(tabs)/home' } as any);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Text accessibilityRole="header" aria-level={1} style={styles.title}>{t('auth.resetTitle')}</Text>
      <Text style={styles.subtitle} accessibilityLiveRegion="polite">{t(step === 'email' ? 'auth.resetSubtitle' : 'auth.codeSent')}</Text>
      {step === 'email' ? (
        <>
          <TextField label={t('auth.email')} autoComplete="email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
          <Button label={t(busy ? 'auth.sending' : 'auth.sendCode')} onPress={() => { void send(); }} disabled={busy} />
        </>
      ) : (
        <>
          {step === 'code' && <TextField label={t('auth.code')} autoComplete="one-time-code" keyboardType="number-pad" value={code} onChangeText={setCode} />}
          <TextField label={t('auth.newPassword')} autoComplete="new-password" secureTextEntry value={password} onChangeText={setPassword} />
          <Button label={t(busy ? 'auth.saving' : 'auth.savePassword')} onPress={() => { void save(); }} disabled={busy} />
          {step === 'code' && <Button label={t('auth.resend')} variant="text" onPress={() => { void send(); }} disabled={busy} />}
        </>
      )}
      <Link href={{ pathname: '/auth/login' } as any} style={styles.link}>{t('auth.signInTitle')}</Link>
    </ScrollView>
  );
}
