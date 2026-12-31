import React, { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AuthScreen } from '@/components/auth/AuthScreen';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { notify } from '@/components/ui/dialogs';
import { useAuth } from '@/contexts/AuthContext';

export default function ResetPassword() {
  const { sendResetCode, resetPassword } = useAuth();
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const send = async () => {
    if (!email.trim()) return setFailed(t('auth.emailMissing'));
    setFailed(null);
    setBusy(true);
    const { error } = await sendResetCode(email.trim());
    setBusy(false);
    if (error) return setFailed(error);
    setStep('code');
  };

  const save = async () => {
    if (!password || (step === 'code' && !code.trim())) return setFailed(t('auth.resetMissing'));
    setFailed(null);
    setBusy(true);
    const { error, signedIn } = await resetPassword(email.trim(), step === 'code' ? code.trim() : null, password);
    setBusy(false);
    if (signedIn) setStep('password'); // the code works only once
    if (error) return setFailed(error);
    notify(t('auth.resetDone'), t('auth.resetDoneBody'));
    router.replace({ pathname: '/(tabs)/home' } as any);
  };

  return (
    <AuthScreen title={t('auth.resetTitle')} subtitle={t(step === 'email' ? 'auth.resetSubtitle' : 'auth.codeSent')} error={failed}>
      {step === 'email' ? (
        <>
          <TextField label={t('auth.email')} autoComplete="email" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
          <Button large label={t(busy ? 'auth.sending' : 'auth.sendCode')} onPress={() => { void send(); }} loading={busy} />
        </>
      ) : (
        <>
          {step === 'code' && <TextField label={t('auth.code')} autoComplete="one-time-code" keyboardType="number-pad" value={code} onChangeText={setCode} />}
          <TextField label={t('auth.newPassword')} autoComplete="new-password" secureTextEntry value={password} onChangeText={setPassword} />
          <Button large label={t(busy ? 'auth.saving' : 'auth.savePassword')} onPress={() => { void save(); }} loading={busy} />
          {step === 'code' && <Button label={t('auth.resend')} variant="text" onPress={() => { void send(); }} disabled={busy} />}
        </>
      )}
      <Button variant="text" label={t('auth.backToSignIn')} onPress={() => router.replace('/auth/login' as any)} />
    </AuthScreen>
  );
}
