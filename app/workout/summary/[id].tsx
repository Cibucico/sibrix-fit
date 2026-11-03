import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { AppText } from '../../../src/components/AppText';
import { Button } from '../../../src/components/Button';
import { Card } from '../../../src/components/Card';
import { PressableScale } from '../../../src/components/PressableScale';
import { Screen } from '../../../src/components/Screen';
import type { EngineExercise } from '../../../src/engine';
import { useUpdateWorkout, useWorkout } from '../../../src/features/workout/hooks';
import { findHighlights, type Highlight } from '../../../src/features/workout/logic';
import { reasonText } from '../../../src/features/workout/reasons';
import { colors, radius, space, touch } from '../../../src/theme/tokens';

const FEELS = [
  { key: 'easy', icon: 'happy-outline' },
  { key: 'right', icon: 'thumbs-up-outline' },
  { key: 'hard', icon: 'flame-outline' },
] as const;

export default function SummaryScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useWorkout(id);
  const update = useUpdateWorkout(id);
  if (!data) return <Screen>{null}</Screen>;
  const feel = data.log.feel ?? null;

  const minutes = Math.max(1, Math.round((data.log.duration_sec ?? 0) / 60));
  const doneSets = data.sets.filter((s) => s.completed).length;
  const highlights = findHighlights({
    workoutId: id,
    sets: data.allSets,
    exercises: data.exercises as Map<string, EngineExercise>,
  });
  const firstTime = data.allSets.every((s) => s.workout_log_id === id);
  const unlocks = data.changes.filter((c) => c.reason_key === 'skillUnlocked');
  const reasons = data.changes
    .filter((c) => c.reason_key !== 'skillUnlocked')
    .map((c) => reasonText(t, c.reason_key, c.reason_params))
    .filter((r): r is string => r !== null);

  const highlightText = (h: Highlight) =>
    h.kind === 'pb'
      ? t('summary.pb', { name: h.name, e1rm: h.e1rm })
      : h.kind === 'repsPb'
        ? t('summary.repsPb', { name: h.name, reps: h.reps })
        : t('summary.holdPb', { name: h.name, seconds: h.seconds });

  return (
    <Screen footer={<Button label={t('summary.done')} onPress={() => router.replace('/today')} />}>
      <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.badge}>
        <Ionicons name="trophy" size={64} color={colors.accent} />
      </Animated.View>
      <AppText variant="display" accessibilityRole="header">
        {t('summary.title')}
      </AppText>
      <AppText tone="muted">{t('summary.stats', { minutes, sets: doneSets })}</AppText>

      <View style={styles.feel}>
        <AppText variant="heading" accessibilityRole="header">
          {t('summary.feelTitle')}
        </AppText>
        <View style={styles.feelRow} accessibilityRole="radiogroup">
          {FEELS.map((f) => {
            const on = feel === f.key;
            return (
              <PressableScale
                key={f.key}
                accessibilityRole="radio"
                aria-checked={on}
                accessibilityLabel={t(`summary.feel.${f.key}`)}
                haptic="select"
                onPress={() => update.mutate({ ...data.log, feel: f.key })}
                style={[styles.feelOption, on && styles.feelOn]}
              >
                <Ionicons name={f.icon} size={26} color={on ? colors.onAccent : colors.text} />
                <AppText variant="label" tone={on ? 'onAccent' : 'default'}>
                  {t(`summary.feel.${f.key}`)}
                </AppText>
              </PressableScale>
            );
          })}
        </View>
        {feel ? (
          <AppText tone="muted" accessibilityLiveRegion="polite">
            {t(`summary.feelReply.${feel}`)}
          </AppText>
        ) : null}
      </View>

      {unlocks.map((u, i) => (
        <Animated.View
          key={i}
          entering={ZoomIn.delay(300 + i * 150).springify().damping(10)}
          style={styles.unlock}
          accessibilityRole="alert"
        >
          <Ionicons name="lock-open" size={36} color={colors.onAccent} />
          <AppText variant="heading" tone="onAccent" style={styles.flex}>
            {reasonText(t, u.reason_key, u.reason_params)}
          </AppText>
        </Animated.View>
      ))}

      <Animated.View entering={FadeInDown.delay(150)} style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t('summary.improved')}
        </AppText>
        <Card>
          {highlights.length ? (
            highlights.map((h) => (
              <View key={h.exerciseId} style={styles.line}>
                <Ionicons name="star" size={20} color={colors.accent} />
                <AppText style={styles.flex}>{highlightText(h)}</AppText>
              </View>
            ))
          ) : (
            <AppText tone="muted">{firstTime ? t('summary.firstTime') : t('summary.noPb')}</AppText>
          )}
        </Card>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t('summary.nextTime')}
        </AppText>
        <Card>
          {reasons.length ? (
            reasons.map((r, i) => (
              <View key={i} style={styles.line}>
                <Ionicons name="arrow-forward-circle" size={20} color={colors.accent} />
                <AppText style={styles.flex}>{r}</AppText>
              </View>
            ))
          ) : (
            <AppText tone="muted">{t('summary.noChanges')}</AppText>
          )}
        </Card>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  feel: { gap: space.md },
  feelRow: { flexDirection: 'row', gap: space.sm },
  feelOption: {
    flex: 1,
    minHeight: touch.minTarget + 32,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  feelOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  badge: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.xl,
  },
  section: { gap: space.sm },
  unlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: 20,
    backgroundColor: colors.accent,
  },
  line: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
});
