import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { PressableScale } from '../../src/components/PressableScale';
import { ProgressBar } from '../../src/components/ProgressBar';
import { Screen } from '../../src/components/Screen';
import { Stepper } from '../../src/components/Stepper';
import { chooseSwap, type EngineExercise, isWeighted } from '../../src/engine';
import { platesFor } from '../../src/demo/rig';
import { useProgressData } from '../../src/features/progress/hooks';
import { ExerciseMedia } from '../../src/features/library/ExerciseMedia';
import { useProfile } from '../../src/features/profile/hooks';
import {
  useCountdown,
  useFinishWorkout,
  useLogSet,
  useSwapExercise,
  useWorkout,
} from '../../src/features/workout/hooks';
import { HurtsSheet } from '../../src/features/workout/HurtsSheet';
import { defaultSetValues, playerPosition } from '../../src/features/workout/logic';
import { RpePicker } from '../../src/features/workout/RpePicker';
import { say, stopVoice, tipFor, useVoice } from '../../src/features/workout/voice';
import { useScreenAwake } from '../../src/features/workout/useScreenAwake';
import { useFormCoachAvailability, useFormCoachResult } from '../../src/features/formCoach/useFormCoach';
import type { PlannedItem } from '../../src/lib/schemas/user';
import { feedback } from '../../src/theme/feedback';
import { colors, radius, space, touch } from '../../src/theme/tokens';

type Phase = 'work' | 'timing' | 'rest';

export default function PlayerScreen() {
  useScreenAwake();
  const coach = useFormCoachAvailability();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isPending } = useWorkout(id);
  const { data: profile } = useProfile();
  const logSet = useLogSet(id);
  const swapExercise = useSwapExercise(id);
  const finish = useFinishWorkout(id);
  const voiceOn = useVoice((s) => s.enabled);
  const toggleVoice = useVoice((s) => s.toggle);

  const [phase, setPhase] = useState<Phase>('work');
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [reps, setReps] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [loadKg, setLoadKg] = useState(0);
  const [rpe, setRpe] = useState<number | null>(null);
  const [hurtsOpen, setHurtsOpen] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  // Timers: 3-2-1 cues, halfway on long holds, and what happens at zero.
  const onSecond = (left: number) => {
    if (left > 0 && left <= 3) say(String(left));
    const hold = item?.target.type === 'time' ? item.target.seconds : 0;
    if (phase === 'timing' && hold >= 20 && left === Math.floor(hold / 2)) say(t('voice.halfway'));
    if (left === 0) {
      setEndsAt(null);
      feedback('success');
      if (phase === 'rest') say(t('voice.restOver'));
      setPhase('work');
    }
  };
  const remaining = useCountdown(endsAt, onSecond);

  const plan = useMemo(() => data?.log.plan ?? [], [data]);
  const sets = useMemo(() => data?.sets ?? [], [data]);
  const pos = playerPosition(plan, sets);
  const item: PlannedItem | undefined = pos ? plan[pos.itemIndex] : undefined;
  const exercise = item ? data?.exercises.get(item.exercise_id) : undefined;
  // Includes the exercise so a swap at the same position also resets the controls.
  const posKey = pos && item ? `${pos.itemIndex}:${pos.setNumber}:${item.exercise_id}` : 'done';
  const weighted = exercise ? isWeighted(exercise) : false;
  const totalSets = plan.reduce((n, p) => n + p.sets, 0);
  const doneSets = Math.min(totalSets, sets.length);
  const { data: history } = useProgressData();
  // Last time: the most recent completed set of this exercise from an earlier workout.
  const lastTime = item
    ? [...(history?.sets ?? [])].reverse().find((s) => s.exercise_id === item.exercise_id && s.completed && s.workout_log_id !== id)
    : undefined;

  // New set: start the controls from the last set of this exercise, else the target.
  // (Adjusting state during render when the position changes, per the React docs.)
  const [controlsFor, setControlsFor] = useState<string | null>(null);
  if (item && controlsFor !== posKey) {
    setControlsFor(posKey);
    const last = [...sets].reverse().find((s) => s.exercise_id === item.exercise_id && s.completed);
    const d = defaultSetValues(item.target, item.load_kg);
    setReps(last?.reps ?? d.reps);
    setSeconds(item.target.type === 'time' ? item.target.seconds : 0);
    setLoadKg(last?.load_kg ?? d.loadKg ?? 0);
    setRpe(null);
  }

  // Back from the camera coach: use the reps / seconds it counted for this set.
  const takeCoachResult = useFormCoachResult((s) => s.take);
  const currentExerciseId = item?.exercise_id;
  useFocusEffect(
    useCallback(() => {
      if (!currentExerciseId) return;
      const counted = takeCoachResult(currentExerciseId);
      if (!counted) return;
      if (counted.reps > 0) setReps(counted.reps);
      if (counted.seconds > 0) setSeconds(counted.seconds);
    }, [currentExerciseId, takeCoachResult]),
  );

  // Voice: announce each set (and a new exercise) when work starts.
  const announced = useRef('');
  useEffect(() => {
    if (phase !== 'work' || !pos || !item || !exercise || announced.current === posKey) return;
    announced.current = posKey;
    const tip = tipFor(exercise.form_tips, pos.setNumber);
    const intro = pos.setNumber === 1 ? `${t('voice.next', { name: exercise.name })} ` : '';
    say(
      intro +
        (item.target.type === 'time'
          ? t('voice.holdStart', { seconds: item.target.seconds, tip })
          : t('voice.setStart', { set: pos.setNumber, total: item.sets, tip })),
    );
  }, [phase, posKey, pos, item, exercise, t]);

  if (isPending) return <Screen>{null}</Screen>;
  if (!data) {
    return (
      <Screen>
        <AppText tone="muted">{t('workout.notFound')}</AppText>
      </Screen>
    );
  }
  if (data.log.status !== 'in_progress') {
    return <Redirect href={{ pathname: '/workout/summary/[id]', params: { id } }} />;
  }

  const candidates = [...data.exercises.values()] as EngineExercise[];
  const inPlan = plan.map((p) => p.exercise_id);
  const equipment = profile?.equipment ?? ['none'];
  const painSwap = exercise
    ? chooseSwap({ exercise, candidates, equipment, exclude: inPlan, preferEasier: true })
    : null;
  const manualSwap = exercise ? chooseSwap({ exercise, candidates, equipment, exclude: inPlan }) : null;

  const goToSummary = async () => {
    stopVoice();
    await finish.mutateAsync();
    say(t('voice.done'));
    router.replace({ pathname: '/workout/summary/[id]', params: { id } });
  };

  const onLog = async () => {
    if (!pos || !item) return;
    const set = {
      workout_log_id: id,
      exercise_id: item.exercise_id,
      set_index: pos.setNumber,
      reps: item.target.type === 'reps' ? reps : null,
      seconds: item.target.type === 'time' ? seconds : null,
      load_kg: weighted ? loadKg : null,
      rpe,
      completed: true,
      pain_flag: false,
    };
    await logSet.mutateAsync(set);
    feedback('success');
    if (playerPosition(plan, [...sets, set]) !== null) {
      setPhase('rest');
      setEndsAt(Date.now() + item.target.rest_sec * 1000);
      say(t('voice.rest', { seconds: item.target.rest_sec }));
    }
  };

  const applySwap = async (to: EngineExercise, kind: 'painSwap' | 'manualSwap') => {
    if (!pos || !item || !exercise) return;
    const next = plan.map((p, i) =>
      i === pos.itemIndex
        ? { ...p, exercise_id: to.id, target: { ...to.target, sets: p.sets }, load_kg: null }
        : p,
    );
    await swapExercise.mutateAsync({
      log: data.log,
      plan: next,
      change: {
        kind,
        exerciseId: exercise.id,
        change: { from: exercise.id, to: to.id },
        reasonKey: kind,
        reasonParams: { exercise: exercise.name, next: to.name },
      },
    });
    setHurtsOpen(false);
    setSwapOpen(false);
  };

  const logPainStop = async () => {
    if (!pos || !item) return;
    await logSet.mutateAsync({
      workout_log_id: id,
      exercise_id: item.exercise_id,
      set_index: pos.setNumber,
      reps: null,
      seconds: null,
      load_kg: null,
      rpe: null,
      completed: false,
      pain_flag: true,
    });
  };

  const openHurts = () => {
    // Stop the exercise first: timers and voice end immediately.
    stopVoice();
    setEndsAt(null);
    setPhase('work');
    feedback('warning');
    setHurtsOpen(true);
  };

  const target = item?.target;
  const primary = (() => {
    if (!pos) return <Button label={t('workout.finish')} loading={finish.isPending} onPress={() => void goToSummary()} />;
    if (phase === 'rest') {
      return <Button variant="secondary" label={t('workout.skipRest')} onPress={() => { setEndsAt(null); setPhase('work'); }} />;
    }
    if (phase === 'timing') {
      return <Button variant="secondary" label={t('workout.stopTimer')} onPress={() => { setEndsAt(null); setPhase('work'); }} />;
    }
    if (target?.type === 'time' && remaining === null && !sets.some((s) => s.exercise_id === item?.exercise_id && s.set_index === pos.setNumber)) {
      return (
        <View style={styles.footerRow}>
          <Button
            variant="secondary"
            label={t('workout.startTimer')}
            style={styles.flex}
            onPress={() => {
              say(t('voice.go'));
              setPhase('timing');
              setEndsAt(Date.now() + target.seconds * 1000);
            }}
          />
          <Button label={t('workout.logSet')} style={styles.flex} loading={logSet.isPending} onPress={() => void onLog()} />
        </View>
      );
    }
    return <Button label={t('workout.logSet')} loading={logSet.isPending} onPress={() => void onLog()} />;
  })();

  return (
    <>
      <Screen
        footer={
          <>
            {primary}
            {/* Always visible while training (CLAUDE.md safety rule). */}
            {pos ? <Button variant="danger" label={t('workout.hurts')} onPress={openHurts} /> : null}
          </>
        }
      >
        <View style={styles.topRow}>
          <AppText variant="label" tone="muted" style={styles.flex}>
            {pos ? t('workout.exerciseOf', { current: pos.itemIndex + 1, total: plan.length }) : ''}
          </AppText>
          <PressableScale
            accessibilityRole="switch"
            accessibilityLabel={voiceOn ? t('workout.voiceOn') : t('workout.voiceOff')}
            aria-checked={voiceOn}
            onPress={toggleVoice}
            style={styles.iconButton}
          >
            <Ionicons name={voiceOn ? 'volume-high' : 'volume-mute'} size={24} color={colors.text} />
          </PressableScale>
          <Button variant="ghost" label={t('workout.endEarly')} onPress={() => void goToSummary()} />
        </View>
        <ProgressBar value={totalSets ? doneSets / totalSets : 0} label={t('workout.setOf', { current: doneSets, total: totalSets })} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} accessibilityRole="list">
          {plan.map((p, i) => {
            const name = data?.exercises.get(p.exercise_id)?.name ?? '';
            const finished = sets.filter((s) => s.exercise_id === p.exercise_id).length >= p.sets;
            const current = pos?.itemIndex === i;
            return (
              <View key={`${p.exercise_id}-${i}`} style={[styles.stripItem, current && styles.stripCurrent, finished && styles.stripDone]}>
                {finished ? <Ionicons name="checkmark-circle" size={16} color={colors.success} /> : null}
                <AppText variant="caption" tone={current ? 'accent' : finished ? 'muted' : 'default'} numberOfLines={1}>
                  {name}
                </AppText>
              </View>
            );
          })}
        </ScrollView>

        {pos && item && exercise && target ? (
          <Animated.View key={posKey + phase} entering={FadeIn.duration(200)} style={styles.body}>
            <ExerciseMedia
              slug={exercise.slug}
              name={exercise.name}
              pattern={exercise.pattern}
              muscles={exercise.muscle_groups}
              videoUrl={exercise.video_url}
              weights={weighted && loadKg > 0}
              plates={platesFor(loadKg)}
              dumbbellKg={loadKg}
              height={220}
            />
            <View style={styles.titleRow}>
              <View style={styles.flex}>
                <AppText variant="title" accessibilityRole="header">
                  {exercise.name}
                </AppText>
                <AppText tone="muted">
                  {t('workout.setOf', { current: pos.setNumber, total: item.sets })} ·{' '}
                  {target.type === 'reps'
                    ? t('workout.targetReps', { low: target.rep_range[0], high: target.rep_range[1] })
                    : t('workout.targetTime', { seconds: target.seconds })}
                  {weighted && item.load_kg ? ` · ${t('workout.load', { kg: item.load_kg })}` : ''}
                </AppText>
                <View style={styles.dots} accessibilityElementsHidden>
                  {Array.from({ length: item.sets }, (_, i) => (
                    <View key={i} style={[styles.dot, i < pos.setNumber - 1 && styles.dotDone, i === pos.setNumber - 1 && styles.dotNow]} />
                  ))}
                </View>
                {lastTime ? (
                  <AppText variant="caption" tone="subtle">
                    {lastTime.seconds
                      ? t('workout.lastTimeSeconds', { seconds: lastTime.seconds })
                      : lastTime.load_kg
                        ? t('workout.lastTimeLoad', { reps: lastTime.reps ?? 0, kg: lastTime.load_kg })
                        : t('workout.lastTimeReps', { reps: lastTime.reps ?? 0 })}
                  </AppText>
                ) : null}
              </View>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={t('workout.howTo')}
                onPress={() => router.push({ pathname: '/exercise/[slug]', params: { slug: exercise.slug } })}
                style={styles.iconButton}
              >
                <Ionicons name="information-circle" size={28} color={colors.accent} />
              </PressableScale>
            </View>

            {phase === 'rest' || phase === 'timing' ? (
              <Card style={styles.timerCard}>
                <AppText variant="label" tone="muted">
                  {phase === 'rest' ? t('workout.rest') : exercise.name}
                </AppText>
                <AppText
                  style={styles.timer}
                  accessibilityRole="timer"
                  accessibilityLabel={t('workout.timeLeft', { seconds: remaining ?? 0 })}
                >
                  {remaining ?? 0}
                </AppText>
                {phase === 'rest' ? (
                  <AppText tone="muted">{t('workout.upNext', { name: exercise.name })}</AppText>
                ) : null}
              </Card>
            ) : (
              <>
                <Card>
                  <AppText tone="accent">{t('workout.formTip', { tip: tipFor(exercise.form_tips, pos.setNumber) })}</AppText>
                </Card>
                <AppText style={styles.bigCount} accessibilityLiveRegion="polite">
                  {target.type === 'reps' ? reps : seconds}
                  <AppText style={styles.bigUnit}>{target.type === 'reps' ? ` ${t('workout.repsUnit')}` : ` ${t('workout.secondsUnit')}`}</AppText>
                </AppText>
                <View style={styles.steppers}>
                  {target.type === 'reps' ? (
                    <Stepper label={t('workout.reps')} value={reps} step={1} min={0} max={100} onChange={setReps} />
                  ) : (
                    <Stepper label={t('workout.seconds')} value={seconds} step={5} min={0} max={600} onChange={setSeconds} />
                  )}
                  {weighted ? (
                    <Stepper label={t('workout.weight')} value={loadKg} step={2.5} min={0} max={400} onChange={setLoadKg} />
                  ) : null}
                </View>
                <RpePicker value={rpe} onChange={setRpe} />
                {coach.available && exercise.pose_trackable ? (
                  <Button
                    variant="secondary"
                    label={t('pose.open')}
                    accessibilityHint={t('pose.openHint')}
                    onPress={() => router.push({ pathname: '/form-coach/[slug]', params: { slug: exercise.slug } })}
                  />
                ) : null}
                {manualSwap ? (
                  swapOpen ? (
                    <Card>
                      <AppText variant="heading">{t('workout.swapTitle')}</AppText>
                      <Button label={t('hurts.tryInstead', { name: manualSwap.name })} onPress={() => void applySwap(manualSwap, 'manualSwap')} />
                      <Button variant="ghost" label={t('common.cancel')} onPress={() => setSwapOpen(false)} />
                    </Card>
                  ) : (
                    <Button variant="secondary" label={t('workout.swap')} onPress={() => setSwapOpen(true)} />
                  )
                ) : null}
              </>
            )}
          </Animated.View>
        ) : (
          <Card>
            <AppText variant="heading">{t('workout.allDone')}</AppText>
          </Card>
        )}
      </Screen>

      <HurtsSheet
        visible={hurtsOpen}
        swap={painSwap}
        onSwap={() => painSwap && void applySwap(painSwap, 'painSwap')}
        onSkip={() => {
          setHurtsOpen(false);
          void logPainStop();
        }}
        onEnd={() => {
          setHurtsOpen(false);
          void logPainStop().then(goToSummary);
        }}
        onCancel={() => setHurtsOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  iconButton: { width: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
  body: { gap: space.lg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  strip: { gap: space.xs, paddingRight: space.lg },
  stripItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    maxWidth: 160,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stripCurrent: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  stripDone: { opacity: 0.7 },
  dots: { flexDirection: 'row', gap: space.xs, marginTop: space.xs },
  dot: { width: 22, height: 6, borderRadius: 3, backgroundColor: colors.surfaceRaised },
  dotDone: { backgroundColor: colors.accent },
  dotNow: { backgroundColor: colors.accentPressed, opacity: 0.6 },
  bigCount: { fontSize: 72, lineHeight: 80, fontWeight: '800', color: colors.text, textAlign: 'center', fontVariant: ['tabular-nums'] },
  bigUnit: { fontSize: 20, fontWeight: '700', color: colors.textMuted },
  // Stacked: two steppers side by side overflow phones narrower than ~430px.
  steppers: { gap: space.md },
  timerCard: { alignItems: 'center', paddingVertical: space.xxl },
  timer: { fontSize: 96, lineHeight: 104, fontWeight: '800', color: colors.accent, fontVariant: ['tabular-nums'] },
  footerRow: { flexDirection: 'row', gap: space.sm },
});
