import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Body from 'react-native-body-highlighter';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { PressableScale } from '../../src/components/PressableScale';
import { Screen } from '../../src/components/Screen';
import { DemoStill } from '../../src/demo/ExerciseDemo';
import { demoFor } from '../../src/demo/moves';
import { STUDIO } from '../../src/demo/characters';
import { HEAT_COLORS } from '../../src/features/muscles/MuscleMap';
import { localDate } from '../../src/features/onboarding/logic';
import { useActiveProgramme, useProfile } from '../../src/features/profile/hooks';
import { useProgressData } from '../../src/features/progress/hooks';
import { computeStreak, weekStart } from '../../src/features/progress/logic';
import { planGrid } from '../../src/features/progress/plan';
import { PlanGrid } from '../../src/features/progress/PlanGrid';
import { useDemoGender } from '../../src/features/settings/hooks';
import { useInProgressWorkout, useTodayPlan } from '../../src/features/workout/hooks';
import type { MuscleGroup } from '../../src/lib/schemas/content';
import { colors, radius, space, touch } from '../../src/theme/tokens';

const localDateOf = (iso: string) => localDate(new Date(iso));

/** Focus areas: a body region to browse, and the muscles it lights up. */
const FOCUS: { key: 'legs' | 'core' | 'chest' | 'back'; muscle: MuscleGroup; side: 'front' | 'back'; slugs: string[] }[] = [
  { key: 'legs', muscle: 'quads', side: 'front', slugs: ['quadriceps', 'calves', 'adductors'] },
  { key: 'core', muscle: 'core', side: 'front', slugs: ['abs', 'obliques'] },
  { key: 'chest', muscle: 'chest', side: 'front', slugs: ['chest', 'triceps', 'deltoids'] },
  { key: 'back', muscle: 'upper_back', side: 'back', slugs: ['upper-back', 'trapezius', 'lower-back'] },
];

/**
 * Today: answers "what do I train now?" in a glance. Streak and week up top,
 * the session as the hero with its start button in the thumb zone, then ways
 * to browse by body area and a peek at today's exercises.
 */
export default function TodayScreen() {
  const { t, i18n } = useTranslation();
  const { data: enrolment } = useActiveProgramme();
  const { data: today } = useTodayPlan();
  const { data: inProgress } = useInProgressWorkout();
  const { data: profile } = useProfile();
  const { data: progress } = useProgressData();
  const { gender } = useDemoGender();

  const todayDate = localDate(new Date());
  const { streak, week } = useMemo(() => {
    const dates = (progress?.workouts ?? []).filter((w) => w.data.status === 'completed').map((w) => localDateOf(w.data.started_at));
    const s = computeStreak({ workoutDates: dates, today: todayDate, daysPerWeek: profile?.days_per_week ?? 3 });
    const monday = weekStart(todayDate);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(`${monday}T12:00:00`);
      d.setDate(d.getDate() + i);
      const iso = localDate(d);
      return { iso, label: d.toLocaleDateString(i18n.language, { weekday: 'narrow' }), done: dates.includes(iso), isToday: iso === todayDate };
    });
    return { streak: s.current, week: days };
  }, [progress, profile?.days_per_week, todayDate, i18n.language]);

  const items = today?.items ?? [];
  const minutes = Math.max(5, Math.round(items.length * 4.5));
  const heroDemo = items.map((i) => demoFor(i.exercise.slug)).find(Boolean) ?? demoFor('bodyweight-squat');

  const start = () =>
    inProgress ? router.push({ pathname: '/workout/[id]', params: { id: inProgress.id } }) : router.push('/workout/checkin');

  return (
    <Screen
      footer={
        today ? <Button label={inProgress ? t('today.resume') : t('today.start')} onPress={start} /> : undefined
      }
    >
      {/* Greeting + streak */}
      <View style={styles.header}>
        <AppText variant="display" accessibilityRole="header" style={styles.flex}>
          {t('today.greeting')}
        </AppText>
        <View style={styles.streak} accessible accessibilityLabel={t('today.streakLabel', { count: streak })}>
          <Ionicons name="flame" size={18} color={streak > 0 ? STUDIO.muscleSupport : colors.textSubtle} />
          <AppText variant="label">{streak}</AppText>
        </View>
      </View>

      {/* This week */}
      <View style={styles.week} accessibilityRole="summary" accessibilityLabel={t('today.weekLabel', { count: week.filter((d) => d.done).length })}>
        {week.map((d) => (
          <View key={d.iso} style={styles.day}>
            <AppText variant="caption" tone={d.isToday ? 'accent' : 'subtle'}>
              {d.label}
            </AppText>
            <View style={[styles.dayDot, d.done && styles.dayDone, d.isToday && !d.done && styles.dayToday]}>
              {d.done ? <Ionicons name="checkmark" size={16} color={colors.onAccent} /> : null}
            </View>
          </View>
        ))}
      </View>

      {/* Hero: today's session */}
      {today ? (
        <Animated.View entering={FadeInDown.springify().damping(18)}>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`${today.day.name}. ${t('today.exerciseCount', { count: items.length })}`}
            accessibilityHint={t('today.start')}
            onPress={start}
            style={styles.hero}
          >
            {heroDemo ? (
              <View style={styles.heroArt} pointerEvents="none">
                <DemoStill demo={heroDemo} gender={gender} />
              </View>
            ) : null}
            <View style={styles.heroScrim} pointerEvents="none" />
            <View style={styles.heroText}>
              <AppText variant="label" tone="accent">
                {inProgress ? t('today.inProgress') : t('today.nextWorkout')}
              </AppText>
              <AppText variant="title">{today.day.name}</AppText>
              <View style={styles.metaRow}>
                <Meta icon="barbell-outline" text={t('today.exerciseCount', { count: items.length })} />
                <Meta icon="time-outline" text={t('today.minutes', { count: minutes })} />
              </View>
              <AppText variant="caption" tone="muted">
                {today.programme.name} · {t('today.weekDay', { week: today.day.week, day: today.day.day_index })}
              </AppText>
            </View>
          </PressableScale>
        </Animated.View>
      ) : null}

      {today ? (
        <PlanGrid
          title={t('plan.title', { weeks: today.programme.weeks })}
          grid={planGrid({
            weeks: today.programme.weeks,
            daysPerWeek: today.programme.days_per_week,
            currentWeek: today.enrolment.data.current_week,
            nextDay: today.enrolment.data.next_day_index,
            completed: today.enrolment.data.status === 'completed',
          })}
        />
      ) : (
        <View style={styles.empty}>
          <AppText variant="title">{enrolment === null ? t('today.setupTitle') : t('today.programmeDone')}</AppText>
          {enrolment === null ? <AppText tone="muted">{t('today.setupBody')}</AppText> : null}
          {/* Also the way back in for people who declined consent during onboarding. */}
          <Button label={t('today.finishSetup')} onPress={() => router.push('/onboarding')} />
          <Button variant="secondary" label={t('today.browseLibrary')} onPress={() => router.navigate('/library')} />
        </View>
      )}

      {/* Focus areas */}
      <View style={styles.section}>
        <AppText variant="heading" accessibilityRole="header">
          {t('today.focusTitle')}
        </AppText>
        <View style={styles.grid}>
          {FOCUS.map((f) => (
            <PressableScale
              key={f.key}
              accessibilityRole="button"
              accessibilityLabel={t(`today.focus.${f.key}`)}
              onPress={() => router.push({ pathname: '/library', params: { muscle: f.muscle } })}
              style={styles.tile}
            >
              <View style={styles.tileBody} pointerEvents="none" importantForAccessibility="no-hide-descendants">
                <Body
                  data={f.slugs.map((slug) => ({ slug: slug as never, intensity: 3 }))}
                  side={f.side}
                  gender={gender}
                  scale={0.38}
                  colors={HEAT_COLORS}
                  border="none"
                  defaultFill="#323944"
                />
              </View>
              <AppText variant="bodyStrong">{t(`today.focus.${f.key}`)}</AppText>
            </PressableScale>
          ))}
        </View>
      </View>

      {/* Today's exercises: a peek carousel */}
      {items.length ? (
        <View style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">
            {t('today.exercisesTitle')}
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>
            {items.map((item) => {
              const demo = demoFor(item.exercise.slug);
              return (
                <PressableScale
                  key={item.slotExerciseId}
                  accessibilityRole="button"
                  accessibilityLabel={t('exercise.openExercise', { name: item.exercise.name })}
                  onPress={() => router.push({ pathname: '/exercise/[slug]', params: { slug: item.exercise.slug } })}
                  style={styles.exCard}
                >
                  <View style={styles.exArt} pointerEvents="none">
                    {demo ? <DemoStill demo={demo} gender={gender} /> : <Ionicons name="barbell" size={36} color={colors.accent} />}
                  </View>
                  <AppText variant="label" numberOfLines={2}>
                    {item.exercise.name}
                  </AppText>
                </PressableScale>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Free 1-on-1 with William */}
      <PressableScale accessibilityRole="button" accessibilityLabel={t('trainer.open')} onPress={() => router.push('/trainer')} style={styles.coach}>
        <Ionicons name="barbell" size={24} color={colors.accent} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{t('trainer.open')}</AppText>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {t('trainer.openHint')}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
      </PressableScale>

      {/* Food diary */}
      <PressableScale accessibilityRole="button" accessibilityLabel={t('food.open')} onPress={() => router.push('/food')} style={styles.coach}>
        <Ionicons name="nutrition" size={24} color={colors.accent} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{t('food.open')}</AppText>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {t('food.openHint')}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
      </PressableScale>

      {/* AI coach */}
      <PressableScale accessibilityRole="button" accessibilityLabel={t('coach.open')} onPress={() => router.push('/coach')} style={styles.coach}>
        <Ionicons name="chatbubble-ellipses" size={24} color={colors.accent} />
        <View style={styles.flex}>
          <AppText variant="bodyStrong">{t('coach.open')}</AppText>
          <AppText variant="caption" tone="muted" numberOfLines={1}>
            {t('coach.openHint')}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
      </PressableScale>
    </Screen>
  );
}

function Meta({ icon, text }: { icon: 'barbell-outline' | 'time-outline'; text: string }) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={16} color={colors.text} />
      <AppText variant="label">{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: space.xs },
  dayDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  dayToday: { borderColor: colors.accent, borderWidth: 2 },
  hero: {
    height: 260,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: STUDIO.stageEdge,
    borderWidth: 1,
    borderColor: colors.border,
  },
  heroArt: { position: 'absolute', top: 0, bottom: 0, right: -20, width: '68%' },
  // A left-to-right darkening so the title stays readable over the coach.
  heroScrim: {
    ...StyleSheet.absoluteFill,
    experimental_backgroundImage: 'linear-gradient(90deg, rgba(11,13,16,0.95) 0%, rgba(11,13,16,0.75) 45%, rgba(11,13,16,0) 75%)',
  } as never,
  heroText: { flex: 1, justifyContent: 'flex-end', padding: space.lg, gap: space.xs, maxWidth: '62%' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  empty: { gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface },
  section: { gap: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: touch.minTarget * 3,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  tileBody: { height: 130, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  carousel: { gap: space.md, paddingRight: space.xl },
  exCard: { width: 150, gap: space.sm },
  exArt: {
    height: 150,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: STUDIO.stageEdge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coach: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: touch.minTarget + 16,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
