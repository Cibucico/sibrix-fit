import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Card } from '../src/components/Card';
import { Chip } from '../src/components/Chip';
import { Screen } from '../src/components/Screen';
import { BookingError, type Slot, useAddSlot, useBookSlot, useCancelBooking, useDeleteSlot, useTrainer } from '../src/features/trainer/api';
import { groupByDay, usedFreeSession } from '../src/features/trainer/logic';
import { colors, radius, space } from '../src/theme/tokens';

const TIMES = [6, 7, 12, 17, 18] as const;

function errorKind(e: unknown) {
  return e instanceof BookingError ? e.kind : 'error';
}

/** Train with William: book one free 1-on-1 a month. William himself sees a slot manager. */
export default function TrainerScreen() {
  const { t, i18n } = useTranslation();
  const { data, isLoading, error, refetch } = useTrainer();
  const book = useBookSlot();
  const cancel = useCancelBooking();
  const add = useAddSlot();
  const del = useDeleteSlot();
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState<number>(7);

  const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Johannesburg' });
  const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Johannesburg' });

  if (isLoading) {
    return (
      <Screen>
        <ActivityIndicator color={colors.accent} />
      </Screen>
    );
  }
  if (error || !data) {
    return (
      <Screen>
        <AppText variant="title" accessibilityRole="header">
          {t('trainer.title')}
        </AppText>
        <AppText tone="muted">{error ? t(`trainer.error.${errorKind(error)}`) : t('trainer.none')}</AppText>
        <Button label={t('trainer.retry')} variant="secondary" onPress={() => void refetch()} />
      </Screen>
    );
  }

  const { trainer, slots, mine, isTrainer } = data;
  const mineStarts = mine.map((b) => b.slot.starts_at);
  const actionError = book.error ?? cancel.error ?? add.error ?? del.error;

  const addSlot = () => {
    const d = new Date();
    d.setDate(d.getDate() + day);
    const ymd = d.toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' });
    const starts = new Date(`${ymd}T${String(hour).padStart(2, '0')}:00:00+02:00`).toISOString();
    add.mutate({ trainer_id: trainer.id, starts_at: starts, minutes: 45, capacity: 2, location: trainer.gym });
  };

  const slotRow = (s: Slot) => {
    const booked = mine.find((b) => b.slot_id === s.id);
    const used = !booked && usedFreeSession(s.starts_at, mineStarts);
    const full = s.spots_left <= 0;
    return (
      <View key={s.id} style={styles.slot}>
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{fmtTime(s.starts_at)}</AppText>
          <AppText variant="caption" tone="muted">
            {t('trainer.slotMeta', { minutes: s.minutes, count: s.spots_left })}
          </AppText>
        </View>
        {isTrainer ? (
          <Button label={t('trainer.remove')} variant="ghost" onPress={() => del.mutate(s.id)} />
        ) : booked ? (
          <Chip label={t('trainer.yours')} selected onToggle={() => undefined} />
        ) : (
          <Button
            label={full ? t('trainer.full') : used ? t('trainer.used') : t('trainer.book')}
            disabled={full || used || book.isPending}
            onPress={() => book.mutate(s.id)}
          />
        )}
      </View>
    );
  };

  return (
    <Screen>
      <View style={styles.hero}>
        <View style={styles.avatar}>
          <Ionicons name="barbell" size={28} color={colors.onAccent} />
        </View>
        <View style={styles.flex}>
          <AppText variant="caption" tone="accent">
            {trainer.gym}
          </AppText>
          <AppText variant="title" accessibilityRole="header">
            {t('trainer.trainWith', { name: trainer.name })}
          </AppText>
        </View>
      </View>
      <AppText tone="muted">{trainer.bio}</AppText>
      <AppText variant="caption" tone="subtle">
        {t('trainer.rule')}
      </AppText>

      {actionError ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {t(`trainer.error.${errorKind(actionError)}`)}
        </AppText>
      ) : null}

      {mine.map((b) => (
        <Card key={b.id} style={styles.mine}>
          <AppText variant="caption" tone="accent">
            {t('trainer.yourSession')}
          </AppText>
          <AppText variant="heading">
            {fmtDay(b.slot.starts_at)}, {fmtTime(b.slot.starts_at)}
          </AppText>
          <AppText tone="muted">{b.slot.location}</AppText>
          <Button label={t('trainer.cancel')} variant="danger" loading={cancel.isPending} onPress={() => cancel.mutate(b.id)} />
        </Card>
      ))}

      {isTrainer ? (
        <Card>
          <AppText variant="heading">{t('trainer.addTitle')}</AppText>
          <View style={styles.chips}>
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <Chip key={d} label={t('trainer.inDays', { count: d })} selected={day === d} onToggle={() => setDay(d)} />
            ))}
          </View>
          <View style={styles.chips}>
            {TIMES.map((h) => (
              <Chip key={h} label={`${String(h).padStart(2, '0')}:00`} selected={hour === h} onToggle={() => setHour(h)} />
            ))}
          </View>
          <Button label={t('trainer.add')} loading={add.isPending} onPress={addSlot} />
        </Card>
      ) : null}

      <AppText variant="heading" accessibilityRole="header">
        {t('trainer.upcoming')}
      </AppText>
      {slots.length === 0 ? <AppText tone="muted">{t('trainer.noSlots', { name: trainer.name })}</AppText> : null}
      {groupByDay(slots).map((g) => (
        <Card key={g.day}>
          <AppText variant="bodyStrong">{fmtDay(g.slots[0]!.starts_at)}</AppText>
          {g.slots.map(slotRow)}
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: space.xs },
  mine: { borderColor: colors.accent },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  slot: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs, borderRadius: radius.md },
});
