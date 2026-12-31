import React, { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useAuth } from '@/contexts/AuthContext';

export default function Login() {
  const { signIn, loading, authError } = useAuth();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const handleLogin = async () => {
    if (submitting || loading) return;
    if (!email.trim() || !password) return setFailed(t('auth.missing'));
    setFailed(null);
    setSubmitting(true);
    const { error } = await signIn(email.trim(), password);
    setSubmitting(false);
    if (error) return setFailed(error);
    router.replace({ pathname: '/(tabs)/home' } as any);
  };

  return (
    <AuthScreen title={t('auth.signInTitle')} subtitle={t('auth.signInSubtitle')} error={failed ?? authError}>
      <TextField label={t('auth.email')} autoComplete="email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
      <TextField label={t('auth.password')} autoComplete="current-password" secureTextEntry returnKeyType="go" onSubmitEditing={() => { void handleLogin(); }} value={password} onChangeText={setPassword} />
      <Button large label={t(submitting ? 'auth.signingIn' : 'auth.signIn')} loading={submitting || loading} onPress={() => { void handleLogin(); }} />
      <Button variant="text" label={t('auth.forgot')} onPress={() => router.push('/auth/reset' as any)} />
      <Button variant="secondary" label={t('auth.createAccount')} onPress={() => router.push('/auth/signup' as any)} />
    </AuthScreen>
  );
}
