import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { PressableScale } from '../../src/components/PressableScale';
import { Screen } from '../../src/components/Screen';
import { useExercise, useExercisesByIds } from '../../src/db/queries';
import { demoFor, hasMistakeDemo, loadKind } from '../../src/demo/moves';
import { ExerciseMedia } from '../../src/features/library/ExerciseMedia';
import { BarbellLoader, DumbbellLoader } from '../../src/features/library/LoadControl';
import { VideoSection } from '../../src/features/library/VideoSection';
import { exerciseHeat } from '../../src/features/muscles/mapping';
import { MuscleMap } from '../../src/features/muscles/MuscleMap';
import type { Exercise } from '../../src/lib/schemas/content';
import { colors, radius, space, touch } from '../../src/theme/tokens';

/** Above this width the demo and body map sit in a column beside the text. */
const WIDE = 960;

export default function ExerciseScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: exercise, isPending } = useExercise(slug);
  const linkIds = [exercise?.easier_variation_id, exercise?.harder_variation_id].filter(
    (id): id is string => !!id,
  );
  const { data: links = [] } = useExercisesByIds(linkIds);
  const [openMistake, setOpenMistake] = useState<number | null>(null);
  const [plates, setPlates] = useState<number[]>([20]);
  const [dumbbellKg, setDumbbellKg] = useState(10);
  const [weights, setWeights] = useState(false);
  const heat = useMemo(() => exerciseHeat(exercise?.muscle_groups ?? []), [exercise?.muscle_groups]);

  if (isPending) return <Screen>{null}</Screen>;
  if (!exercise) {
    return (
      <Screen>
        <AppText tone="muted">{t('exercise.notFound')}</AppText>
      </Screen>
    );
  }

  const wide = width >= WIDE;
  const easier = links.find((e) => e.id === exercise.easier_variation_id);
  const harder = links.find((e) => e.id === exercise.harder_variation_id);
  const target = exercise.target;
  const targetText =
    target.type === 'reps'
      ? t('exercise.repsTarget', { sets: target.sets, low: target.rep_range[0], high: target.rep_range[1] })
      : t('exercise.timeTarget', { sets: target.sets, seconds: target.seconds });
  const muscleNames = exercise.muscle_groups.map((m) => t(`filters.muscle.${m}`)).join(' · ');
  const hasFaults = exercise.common_mistakes.some((_, i) => hasMistakeDemo(exercise.slug, i));
  const load = loadKind(demoFor(exercise.slug));

  const media = (
    <ExerciseMedia
      slug={exercise.slug}
      name={exercise.name}
      pattern={exercise.pattern}
      muscles={exercise.muscle_groups}
      videoUrl={exercise.video_url}
      height={wide ? 360 : 280}
      showControls
      plates={plates}
      dumbbellKg={dumbbellKg}
      weights={weights}
    />
  );

  const loader = load ? (
    <View style={styles.loader}>
      <PressableScale
        accessibilityRole="switch"
        aria-checked={weights}
        accessibilityLabel={weights ? t('load.remove') : t('load.add')}
        accessibilityHint={t('load.hint')}
        haptic="select"
        onPress={() => setWeights((w) => !w)}
        style={[styles.weightsButton, weights && styles.weightsButtonOn]}
      >
        <Ionicons name={weights ? 'remove-circle' : 'barbell'} size={20} color={weights ? colors.onAccent : colors.accent} />
        <AppText variant="label" tone={weights ? 'onAccent' : 'accent'}>
          {weights ? t('load.remove') : t('load.add')}
        </AppText>
      </PressableScale>
      {weights && load === 'barbell' ? <BarbellLoader plates={plates} onChange={setPlates} /> : null}
      {weights && load === 'dumbbell' ? <DumbbellLoader kg={dumbbellKg} onChange={setDumbbellKg} /> : null}
    </View>
  ) : null;

  const muscles = (
    <Section title={t('muscles.title')}>
      <Card>
        <MuscleMap data={heat} label={t('muscles.mapLabel', { muscles: muscleNames })} scale={wide ? 0.7 : 0.62} />
      </Card>
    </Section>
  );

  const details = (
    <>
      <Animated.View entering={FadeInDown.springify().damping(18)} style={styles.titleBlock}>
        <View style={styles.tags}>
          <Tag text={t(`filters.pattern.${exercise.pattern}`)} />
          <Tag text={t(`filters.level.${exercise.level}`)} />
          {exercise.equipment.map((e) => (
            <Tag key={e} text={t(`filters.equipment.${e}`)} muted />
          ))}
        </View>
        <AppText variant="display" accessibilityRole="header">
          {exercise.name}
        </AppText>
        <View style={styles.statRow}>
          <Stat icon="repeat" text={`${targetText}${exercise.per_side ? ` (${t('exercise.perSide')})` : ''}`} />
          <Stat icon="timer-outline" text={t('exercise.rest', { seconds: target.rest_sec })} />
        </View>
      </Animated.View>

      {exercise.safety_note ? (
        <Card style={styles.safety}>
          <View style={styles.row}>
            <Ionicons name="warning" size={20} color={colors.warning} />
            <AppText variant="label" tone="warning">
              {t('exercise.safety')}
            </AppText>
          </View>
          <AppText>{exercise.safety_note}</AppText>
        </Card>
      ) : null}

      <Section title={t('exercise.steps')}>
        {exercise.steps.map((step, i) => (
          <View key={i} style={[styles.step, styles.stepCard]}>
            <View style={styles.stepNumber}>
              <AppText variant="label" tone="onAccent">
                {i + 1}
              </AppText>
            </View>
            <AppText style={styles.flex}>{step}</AppText>
          </View>
        ))}
      </Section>

      <Section title={t('exercise.formTips')}>
        <View style={styles.cues}>
          {exercise.form_tips.map((tip, i) => (
            <View key={i} style={styles.cue}>
              <Ionicons name="checkmark-circle" size={18} color={colors.success} />
              <AppText variant="label" style={styles.shrink}>
                {tip}
              </AppText>
            </View>
          ))}
        </View>
      </Section>

      <Section title={t('exercise.mistakes')} hint={hasFaults ? t('exercise.mistakesHint') : undefined}>
        {exercise.common_mistakes.map((m, i) => {
          if (!hasMistakeDemo(exercise.slug, i)) return <Bullet key={i} icon="close-circle" color={colors.danger} text={m} />;
          const front = demoFor(exercise.slug)?.faults[i];
          const frontView = !!front && 'front' in front && front.front === 'knees';
          const open = openMistake === i;
          return (
            <Animated.View key={i} layout={LinearTransition.duration(220)} style={[styles.mistake, open && styles.mistakeOpen]}>
              <PressableScale
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                accessibilityLabel={m}
                accessibilityHint={open ? t('exercise.hideMistake') : t('exercise.watchMistake')}
                onPress={() => setOpenMistake(open ? null : i)}
                style={styles.mistakeHead}
              >
                <Ionicons name="close-circle" size={22} color={colors.danger} />
                <AppText style={styles.flex}>{m}</AppText>
                <View style={[styles.watch, open && styles.watchOn]}>
                  <Ionicons name={open ? 'stop' : 'play'} size={14} color={open ? colors.onDanger : colors.danger} />
                  <AppText variant="caption" tone={open ? 'onAccent' : 'danger'}>
                    {open ? t('exercise.hide') : t('exercise.watch')}
                  </AppText>
                </View>
              </PressableScale>
              {open ? (
                <Animated.View entering={FadeIn.duration(250)} style={styles.mistakeBody}>
                  <ExerciseMedia
                    slug={exercise.slug}
                    name={exercise.name}
                    pattern={exercise.pattern}
                    muscles={exercise.muscle_groups}
                    mistake={i}
                    plates={plates}
                    dumbbellKg={dumbbellKg}
                    weights={weights}
                    height={wide ? 300 : 230}
                  />
                  <View style={styles.row}>
                    <View style={[styles.legendDot, styles.dotRed]} />
                    <AppText variant="caption" tone="muted" style={styles.flex}>
                      {frontView ? t('demo.faultLegendFront') : t('demo.faultLegend')}
                    </AppText>
                  </View>
                </Animated.View>
              ) : null}
            </Animated.View>
          );
        })}
      </Section>

      {wide ? null : muscles}

      {easier ? <VariationLink label={t('exercise.easier')} exercise={easier} icon="arrow-down" /> : null}
      {harder ? <VariationLink label={t('exercise.harder')} exercise={harder} icon="arrow-up" /> : null}
    </>
  );

  if (wide) {
    return (
      <Screen wide>
        <View style={styles.columns}>
          <View style={styles.side}>
            {media}
            {loader}
            <VideoSection slug={exercise.slug} name={exercise.name} />
            {muscles}
          </View>
          <View style={styles.main}>{details}</View>
        </View>
      </Screen>
    );
  }
  return (
    <Screen>
      {media}
      {loader}
      <VideoSection slug={exercise.slug} name={exercise.name} />
      {details}
    </Screen>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
        {hint ? (
          <AppText variant="caption" tone="muted">
            {hint}
          </AppText>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Tag({ text, muted = false }: { text: string; muted?: boolean }) {
  return (
    <View style={[styles.tag, muted && styles.tagMuted]}>
      <AppText variant="caption" tone={muted ? 'muted' : 'accent'}>
        {text}
      </AppText>
    </View>
  );
}

function Stat({ icon, text }: { icon: 'repeat' | 'timer-outline'; text: string }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={18} color={colors.accent} />
      <AppText variant="label">{text}</AppText>
    </View>
  );
}

function Bullet({
  icon,
  color,
  text,
}: {
  icon: 'checkmark-circle' | 'close-circle';
  color: string;
  text: string;
}) {
  return (
    <View style={styles.step}>
      <Ionicons name={icon} size={22} color={color} />
      <AppText style={styles.flex}>{text}</AppText>
    </View>
  );
}

function VariationLink({
  label,
  exercise,
  icon,
}: {
  label: string;
  exercise: Exercise;
  icon: 'arrow-down' | 'arrow-up';
}) {
  const { t } = useTranslation();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${t('exercise.openExercise', { name: exercise.name })}`}
      onPress={() => router.push({ pathname: '/exercise/[slug]', params: { slug: exercise.slug } })}
      style={styles.link}
    >
      <Ionicons name={icon} size={22} color={colors.accent} />
      <View style={styles.flex}>
        <AppText variant="caption" tone="muted">
          {label}
        </AppText>
        <AppText variant="bodyStrong">{exercise.name}</AppText>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', gap: space.xxl, alignItems: 'flex-start' },
  loader: { gap: space.sm },
  weightsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: touch.minTarget,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.accent,
    alignSelf: 'flex-start',
  },
  weightsButtonOn: { backgroundColor: colors.accent },
  // minWidth 0 lets long text wrap instead of pushing the column off-screen.
  side: {
    flex: 1.05,
    minWidth: 0,
    gap: space.lg,
    // Desktop: the coach stays in view while the instructions scroll.
    ...(Platform.OS === 'web' ? ({ position: 'sticky', top: space.lg } as unknown as ViewStyle) : null),
  },
  main: { flex: 1, minWidth: 0, gap: space.lg },
  stepCard: {
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cues: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    maxWidth: '100%',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(91,227,138,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(91,227,138,0.35)',
  },
  shrink: { flexShrink: 1 },
  titleBlock: { gap: space.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  tag: {
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  tagMuted: { backgroundColor: colors.surfaceRaised },
  statRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  safety: { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  section: { gap: space.md },
  sectionHead: { gap: space.xxs },
  step: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  mistake: {
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  mistakeOpen: { borderColor: colors.danger },
  mistakeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    minHeight: touch.minTarget + 8,
  },
  watch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    minHeight: 32,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  watchOn: { backgroundColor: colors.danger },
  mistakeBody: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  dotRed: { backgroundColor: colors.danger },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
