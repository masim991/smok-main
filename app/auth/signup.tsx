import React, { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { notify } from '@/components/ui/dialogs';
import { useAuth } from '@/contexts/AuthContext';

export default function Signup() {
  const { signUp, loading } = useAuth();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const handleSignup = async () => {
    if (submitting || loading) return;
    if (!email.trim() || !password) return setFailed(t('auth.missing'));
    setFailed(null);
    setSubmitting(true);
    const { error, emailSent } = await signUp(email.trim(), password, nickname.trim() || undefined);
    setSubmitting(false);
    if (error) return setFailed(error);
    if (emailSent) {
      notify(t('auth.verifyTitle'), t('auth.verifyBody'));
      router.replace({ pathname: '/auth/login' } as any);
    }
  };

  return (
    <AuthScreen title={t('auth.signupTitle')} subtitle={t('auth.signupSubtitle')} error={failed}>
      <TextField label={t('auth.email')} autoComplete="email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
      <TextField label={t('auth.password')} autoComplete="new-password" secureTextEntry value={password} onChangeText={setPassword} />
      <TextField label={t('auth.nicknamePlaceholder')} autoComplete="nickname" returnKeyType="go" onSubmitEditing={() => { void handleSignup(); }} value={nickname} onChangeText={setNickname} />
      <Button large label={t(submitting ? 'auth.creatingAccount' : 'auth.signUp')} loading={submitting || loading} onPress={() => { void handleSignup(); }} />
      <Button variant="text" label={t('auth.haveAccount')} onPress={() => router.replace('/auth/login' as any)} />
    </AuthScreen>
  );
}
