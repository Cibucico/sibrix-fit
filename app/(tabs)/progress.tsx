import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { BarChart } from '../../src/components/BarChart';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { Stepper } from '../../src/components/Stepper';
import type { EngineExercise } from '../../src/engine';
import { localDate } from '../../src/features/onboarding/logic';
import { useProfile } from '../../src/features/profile/hooks';
import { levelHeat } from '../../src/features/muscles/mapping';
import { MuscleMap } from '../../src/features/muscles/MuscleMap';
import { useLogWeight, useProgressData } from '../../src/features/progress/hooks';
import { muscleRecovery } from '../../src/features/progress/plan';
import {
  computeStreak,
  maxGapDays,
  monthlyRecap,
  type PersonalBest,
  personalBests,
  weeklyVolume,
} from '../../src/features/progress/logic';
import { useHasHealthConsent } from '../../src/features/workout/hooks';
import { colors, space } from '../../src/theme/tokens';

const localDateOf = (iso: string) => localDate(new Date(iso));

export default function ProgressScreen() {
  const { t, i18n } = useTranslation();
  const { data } = useProgressData();
  const { data: profile } = useProfile();
  const consent = useHasHealthConsent();
  const logWeight = useLogWeight();
  const today = localDate(new Date());
  const lastWeight = data?.body.at(-1)?.weight_kg ?? 70;
  const [weight, setWeight] = useState<number | null>(null);

  if (!data) return <Screen>{null}</Screen>;
  const exercises = data.exercises as Map<string, EngineExercise>;
  const done = data.workouts.filter((w) => w.data.status === 'completed');
  const days = profile?.days_per_week ?? 3;
  const streak = computeStreak({
    workoutDates: done.map((w) => localDateOf(w.data.started_at)),
    today,
    daysPerWeek: days,
  });
  const volume = weeklyVolume({ workouts: data.workouts, sets: data.sets, today, weeks: 8, localDateOf });
  const recap = monthlyRecap({ month: today.slice(0, 7), workouts: data.workouts, sets: data.sets, exercises, localDateOf });
  const pbs = personalBests(data.sets, exercises);
  const recovery = muscleRecovery({
    workouts: done.map((w) => ({ id: w.id, startedAt: w.data.started_at })),
    sets: data.sets,
    musclesOf: (id) => exercises.get(id)?.muscle_groups,
    now: new Date(),
  });
  const recoveryHeat = levelHeat(recovery);
  const shortDate = (d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });
  const todaysWeigh = data.body.find((b) => b.measured_on === today);

  const pbText = (p: PersonalBest) =>
    p.kind === 'e1rm'
      ? t('progress.pbE1rm', { value: p.value, load: p.loadKg, reps: p.reps })
      : p.kind === 'reps'
        ? t('progress.pbReps', { value: p.value })
        : t('progress.pbHold', { value: p.value });

  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('progress.title')}
      </AppText>

      <Card style={styles.streak}>
        <View style={styles.rowCenter}>
          <Ionicons name="flame" size={40} color={streak.current ? colors.accent : colors.textSubtle} />
          <View style={styles.flex}>
            <AppText variant="heading">
              {streak.current ? t('progress.streak', { count: streak.current }) : t('progress.noStreak')}
            </AppText>
            <AppText variant="caption" tone="muted">
              {t('progress.bestStreak', { count: streak.best })} ·{' '}
              {streak.freezeUsedThisWeek ? t('progress.freezeUsed') : t('progress.freezeReady')}
            </AppText>
          </View>
        </View>
        <AppText variant="caption" tone="muted">
          {t('progress.streakHint', { days: maxGapDays(days) })}
        </AppText>
      </Card>

      <Card>
        <AppText variant="heading" accessibilityRole="header">
          {t('recovery.title')}
        </AppText>
        <AppText tone="muted">{recoveryHeat.length ? t('recovery.hint') : t('recovery.empty')}</AppText>
        <MuscleMap
          data={recoveryHeat}
          label={t('recovery.label')}
          levels={[t('recovery.level3'), t('recovery.level2'), t('recovery.level1')]}
        />
      </Card>

      {done.length === 0 ? (
        <Card>
          <AppText tone="muted">{t('progress.empty')}</AppText>
        </Card>
      ) : (
        <>
          <Card>
            <AppText variant="heading">{t('progress.thisMonth')}</AppText>
            <View style={styles.stats}>
              <Stat value={recap.workouts} label={t('recap.workouts')} />
              <Stat value={recap.minutes} label={t('recap.minutes')} />
              <Stat value={recap.sets} label={t('recap.sets')} />
            </View>
            <Button variant="secondary" label={t('progress.seeRecap')} onPress={() => router.push('/progress/recap')} />
          </Card>

          <Card>
            <AppText variant="heading">{t('progress.volume')}</AppText>
            <BarChart
              bars={volume.map((v) => ({
                key: v.weekStart,
                value: v.sets,
                label: shortDate(v.weekStart),
                a11y: t('progress.volumeLabel', { date: shortDate(v.weekStart), sets: v.sets }),
              }))}
            />
          </Card>

          <Card>
            <AppText variant="heading">{t('progress.pbs')}</AppText>
            {pbs.length ? (
              pbs.map((p) => (
                <View key={p.exerciseId} style={styles.pbRow}>
                  <AppText style={styles.flex}>{p.name}</AppText>
                  <AppText tone="accent" variant="label">
                    {pbText(p)}
                  </AppText>
                </View>
              ))
            ) : (
              <AppText tone="muted">{t('progress.noPbs')}</AppText>
            )}
          </Card>
        </>
      )}

      <Card>
        <AppText variant="heading">{t('progress.skills')}</AppText>
        <AppText tone="muted">{t('progress.skillsHint')}</AppText>
        <Button variant="secondary" label={t('progress.openSkills')} onPress={() => router.push('/skills')} />
      </Card>

      <Card>
        <AppText variant="heading">{t('progress.bodyWeight')}</AppText>
        {consent ? (
          <>
            {data.body.length ? (
              <BarChart
                baseline={Math.max(0, Math.min(...data.body.map((b) => b.weight_kg ?? 0)) - 5)}
                bars={data.body.slice(-8).map((b) => ({
                  key: b.id,
                  value: b.weight_kg ?? 0,
                  label: shortDate(b.measured_on),
                  a11y: t('progress.weightPoint', { date: shortDate(b.measured_on), kg: b.weight_kg ?? 0 }),
                }))}
              />
            ) : (
              <AppText tone="muted">{t('progress.noWeight')}</AppText>
            )}
            <Stepper
              label={t('progress.weightLabel')}
              value={weight ?? todaysWeigh?.weight_kg ?? lastWeight}
              step={0.5}
              min={20}
              max={400}
              onChange={setWeight}
            />
            <Button
              label={logWeight.isSuccess && weight === null ? t('progress.weightSaved') : t('progress.logWeight')}
              loading={logWeight.isPending}
              onPress={() =>
                logWeight.mutate(
                  {
                    existingId: todaysWeigh?.id,
                    stat: { measured_on: today, weight_kg: weight ?? todaysWeigh?.weight_kg ?? lastWeight, notes: null },
                  },
                  { onSuccess: () => setWeight(null) },
                )
              }
            />
          </>
        ) : (
          <AppText tone="muted">{t('progress.weightNeedsConsent')}</AppText>
        )}
      </Card>
    </Screen>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="title" tone="accent">
        {value}
      </AppText>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  streak: { backgroundColor: colors.accentSoft, borderColor: colors.accentSoft },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  stats: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1, alignItems: 'center' },
  pbRow: { flexDirection: 'row', gap: space.sm, alignItems: 'baseline', paddingVertical: space.xs },
});
