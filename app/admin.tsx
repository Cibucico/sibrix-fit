import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Switch, TextInput, View } from 'react-native';

import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { Screen } from '../src/components/Screen';
import {
  useAddTrainer,
  useAdminData,
  useCancelAnyBooking,
  useIsAdmin,
  useLinkTrainer,
  useSetFlag,
  useSetTrainerActive,
} from '../src/features/admin/api';
import { colors, radius, space, touch } from '../src/theme/tokens';

function Field(props: React.ComponentProps<typeof TextInput>) {
  return <TextInput placeholderTextColor={colors.textSubtle} autoCapitalize="none" style={styles.input} {...props} />;
}

/** Staff-only admin: stats, trainers (link William's login), bookings and feature flags. RLS enforces access. */
export default function AdminScreen() {
  const { t, i18n } = useTranslation();
  const { data: isAdmin, isLoading: checking } = useIsAdmin();
  const { data, isLoading, error } = useAdminData();
  const link = useLinkTrainer();
  const addTrainer = useAddTrainer();
  const setActive = useSetTrainerActive();
  const cancel = useCancelAnyBooking();
  const setFlag = useSetFlag();
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [newName, setNewName] = useState('');
  const [newGym, setNewGym] = useState('');

  if (checking || (isAdmin && isLoading)) {
    return (
      <Screen>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }
  if (!isAdmin || !data) {
    return (
      <Screen>
        <AppText variant="title" accessibilityRole="header">
          {t('admin.title')}
        </AppText>
        <AppText tone="muted">{error ? t('admin.error') : t('admin.denied')}</AppText>
        <Button label={t('admin.back')} variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const fmt = (iso: string) =>
    new Date(iso).toLocaleString(i18n.language, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Johannesburg' });
  const mutError = link.error ?? addTrainer.error ?? setActive.error ?? cancel.error ?? setFlag.error;
  const stats = [
    ['users', data.stats.users],
    ['signedUp', data.stats.signed_up],
    ['workouts7d', data.stats.workouts_7d],
    ['bookings', data.stats.bookings_upcoming],
    ['slots', data.stats.slots_upcoming],
  ] as const;

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('admin.title')}
      </AppText>
      {mutError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {mutError.message.includes('no_such_user') ? t('admin.noSuchUser') : t('admin.error')}
        </AppText>
      ) : null}

      <View style={styles.stats}>
        {stats.map(([k, v]) => (
          <Card key={k} style={styles.stat}>
            <AppText variant="display">{v}</AppText>
            <AppText variant="caption" tone="muted">
              {t(`admin.stats.${k}`)}
            </AppText>
          </Card>
        ))}
      </View>

      <AppText variant="heading" accessibilityRole="header">
        {t('admin.trainers')}
      </AppText>
      {data.trainers.map((tr) => (
        <Card key={tr.id}>
          <View style={styles.row}>
            <View style={styles.flex}>
              <AppText variant="bodyStrong">{tr.name}</AppText>
              <AppText variant="caption" tone={tr.user_id ? 'accent' : 'muted'}>
                {tr.user_id ? t('admin.linked') : t('admin.notLinked')}
              </AppText>
            </View>
            <Switch
              accessibilityLabel={t('admin.active', { name: tr.name })}
              value={tr.active}
              onValueChange={(active) => setActive.mutate({ id: tr.id, active })}
              trackColor={{ true: colors.accent, false: colors.border }}
            />
          </View>
          <Field
            placeholder={t('admin.trainerEmail')}
            keyboardType="email-address"
            value={emails[tr.id] ?? ''}
            onChangeText={(v) => setEmails((e) => ({ ...e, [tr.id]: v }))}
            accessibilityLabel={t('admin.trainerEmail')}
          />
          <Button
            label={t('admin.link')}
            variant="secondary"
            disabled={!emails[tr.id]?.includes('@')}
            loading={link.isPending}
            onPress={() => link.mutate({ trainerId: tr.id, email: emails[tr.id]! })}
          />
        </Card>
      ))}
      <Card>
        <AppText variant="bodyStrong">{t('admin.addTrainer')}</AppText>
        <Field placeholder={t('admin.name')} value={newName} onChangeText={setNewName} autoCapitalize="words" accessibilityLabel={t('admin.name')} />
        <Field placeholder={t('admin.gym')} value={newGym} onChangeText={setNewGym} autoCapitalize="words" accessibilityLabel={t('admin.gym')} />
        <Button
          label={t('admin.add')}
          disabled={newName.trim().length < 2}
          loading={addTrainer.isPending}
          onPress={() => addTrainer.mutate({ name: newName.trim(), gym: newGym.trim() }, { onSuccess: () => setNewName('') })}
        />
      </Card>

      <AppText variant="heading" accessibilityRole="header">
        {t('admin.bookings')}
      </AppText>
      {data.bookings.length === 0 ? <AppText tone="muted">{t('admin.noBookings')}</AppText> : null}
      {data.bookings.map((b) => (
        <View key={b.id} style={[styles.row, styles.booking]}>
          <View style={styles.flex}>
            <AppText variant="bodyStrong">
              {fmt(b.starts_at)} · {b.trainer}
            </AppText>
            <AppText variant="caption" tone="muted">
              {b.email} · {t(`admin.status.${b.status === 'booked' ? 'booked' : 'cancelled'}`)}
            </AppText>
          </View>
          {b.status === 'booked' ? <Button label={t('admin.cancel')} variant="ghost" onPress={() => cancel.mutate(b.id)} /> : null}
        </View>
      ))}

      <AppText variant="heading" accessibilityRole="header">
        {t('admin.features')}
      </AppText>
      {data.config.map((c) => (
        <View key={c.key} style={[styles.row, styles.booking]}>
          <AppText style={styles.flex}>{c.key}</AppText>
          <Switch
            accessibilityLabel={c.key}
            value={c.value.enabled === true}
            onValueChange={(enabled) => setFlag.mutate({ key: c.key, enabled })}
            trackColor={{ true: colors.accent, false: colors.border }}
          />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  stat: { flexGrow: 1, flexBasis: '30%', minWidth: 100 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, gap: space.xs },
  booking: { padding: space.md, borderRadius: radius.md, backgroundColor: colors.surface },
  input: {
    minHeight: touch.minTarget,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    color: colors.text,
    backgroundColor: colors.bg,
  },
});
