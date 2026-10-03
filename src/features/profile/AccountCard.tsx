import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput } from 'react-native';
import { z } from 'zod';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { useSyncStore } from '../../db/sync/SyncProvider';
import { supabase } from '../../lib/supabase';
import { colors, radius, space, touch } from '../../theme/tokens';

const EmailSchema = z.email();
const CodeSchema = z.string().regex(/^\d{6,10}$/);

type Phase = 'idle' | 'code' | 'done';

/**
 * Guest → permanent account. Adds an email to the anonymous user (same user
 * id, so no data moves) and confirms it with the one-time code Supabase emails.
 */
export function AccountCard() {
  const { t } = useTranslation();
  const status = useSyncStore((s) => s.status);
  const userId = useSyncStore((s) => s.userId);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase || !userId) return;
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email && !data.user.is_anonymous) setSignedInEmail(data.user.email);
    });
  }, [userId, phase]);

  if (!supabase) {
    return (
      <Card>
        <AppText variant="heading">{t('profile.guest')}</AppText>
        <AppText tone="muted">{t('profile.cloudOff')}</AppText>
      </Card>
    );
  }
  const client = supabase;

  if (signedInEmail) {
    return (
      <Card>
        <AppText variant="heading">{t('profile.signedInAs', { email: signedInEmail })}</AppText>
        {phase === 'done' ? <AppText tone="accent">{t('profile.emailSaved')}</AppText> : null}
      </Card>
    );
  }

  const offline = status === 'offline' || !userId;

  const sendCode = async () => {
    const parsed = EmailSchema.safeParse(email.trim());
    if (!parsed.success) return setMessage(t('profile.invalidEmail'));
    setBusy(true);
    setMessage(null);
    const { error } = await client.auth.updateUser({ email: parsed.data });
    setBusy(false);
    if (error) return setMessage(t('common.error'));
    setPhase('code');
  };

  const verify = async () => {
    const parsed = CodeSchema.safeParse(code.trim());
    if (!parsed.success) return setMessage(t('profile.invalidCode'));
    setBusy(true);
    setMessage(null);
    const { error } = await client.auth.verifyOtp({
      email: email.trim(),
      token: parsed.data,
      type: 'email_change',
    });
    setBusy(false);
    if (error) return setMessage(t('profile.invalidCode'));
    setPhase('done');
  };

  return (
    <Card>
      <AppText variant="heading">{t('profile.guest')}</AppText>
      <AppText tone="muted">{t('profile.guestBody')}</AppText>
      {offline ? (
        <AppText variant="caption" tone="muted">
          {t('profile.needsOnline')}
        </AppText>
      ) : phase === 'idle' ? (
        <>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder={t('profile.emailPlaceholder')}
            placeholderTextColor={colors.textSubtle}
            accessibilityLabel={t('profile.emailLabel')}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            style={styles.input}
          />
          <Button label={t('profile.sendCode')} loading={busy} onPress={() => void sendCode()} />
        </>
      ) : (
        <>
          <AppText>{t('profile.codeSent', { email: email.trim() })}</AppText>
          <TextInput
            value={code}
            onChangeText={setCode}
            placeholder="123456"
            placeholderTextColor={colors.textSubtle}
            accessibilityLabel={t('profile.codeLabel')}
            keyboardType="number-pad"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={10}
            style={styles.input}
          />
          <Button label={t('profile.verify')} loading={busy} onPress={() => void verify()} />
        </>
      )}
      {message ? (
        <AppText tone="danger" accessibilityRole="alert">
          {message}
        </AppText>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: touch.minTarget + 4,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
    color: colors.text,
    fontSize: 17,
  },
});
