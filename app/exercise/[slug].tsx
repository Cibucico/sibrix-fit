import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { PressableScale } from '../../src/components/PressableScale';
import { Screen } from '../../src/components/Screen';
import { useExercise, useExercisesByIds } from '../../src/db/queries';
import { PATTERN_ICON } from '../../src/features/library/patternIcon';
import type { Exercise } from '../../src/lib/schemas/content';
import { colors, radius, space } from '../../src/theme/tokens';

export default function ExerciseScreen() {
  const { t } = useTranslation();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: exercise, isPending } = useExercise(slug);
  const linkIds = [exercise?.easier_variation_id, exercise?.harder_variation_id].filter(
    (id): id is string => !!id,
  );
  const { data: links = [] } = useExercisesByIds(linkIds);

  if (isPending) return <Screen>{null}</Screen>;
  if (!exercise) {
    return (
      <Screen>
        <AppText tone="muted">{t('exercise.notFound')}</AppText>
      </Screen>
    );
  }

  const easier = links.find((e) => e.id === exercise.easier_variation_id);
  const harder = links.find((e) => e.id === exercise.harder_variation_id);
  const target = exercise.target;
  const targetText =
    target.type === 'reps'
      ? t('exercise.repsTarget', { sets: target.sets, low: target.rep_range[0], high: target.rep_range[1] })
      : t('exercise.timeTarget', { sets: target.sets, seconds: target.seconds });

  return (
    <Screen>
      <View
        style={styles.media}
        accessible
        accessibilityRole="image"
        accessibilityLabel={t('exercise.mediaPlaceholder')}
      >
        <Ionicons name={PATTERN_ICON[exercise.pattern]} size={72} color={colors.accent} />
        <AppText variant="caption" tone="muted">
          {t('exercise.mediaPlaceholder')}
        </AppText>
      </View>

      <Animated.View entering={FadeInDown.springify().damping(18)} style={styles.titleBlock}>
        <AppText variant="caption" tone="accent">
          {t(`filters.pattern.${exercise.pattern}`)} · {t(`filters.level.${exercise.level}`)}
        </AppText>
        <AppText variant="title" accessibilityRole="header">
          {exercise.name}
        </AppText>
        <AppText variant="bodyStrong">
          {targetText}
          {exercise.per_side ? ` (${t('exercise.perSide')})` : ''}
        </AppText>
        <AppText tone="muted">{t('exercise.rest', { seconds: target.rest_sec })}</AppText>
      </Animated.View>

      {exercise.safety_note ? (
        <Card style={styles.safety}>
          <AppText variant="label" tone="warning">
            {t('exercise.safety')}
          </AppText>
          <AppText>{exercise.safety_note}</AppText>
        </Card>
      ) : null}

      <Section title={t('exercise.steps')}>
        {exercise.steps.map((step, i) => (
          <View key={i} style={styles.step}>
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
        {exercise.form_tips.map((tip, i) => (
          <Bullet key={i} icon="checkmark-circle" color={colors.success} text={tip} />
        ))}
      </Section>

      <Section title={t('exercise.mistakes')}>
        {exercise.common_mistakes.map((m, i) => (
          <Bullet key={i} icon="close-circle" color={colors.danger} text={m} />
        ))}
      </Section>

      <Section title={t('exercise.muscles')}>
        <AppText tone="muted">
          {exercise.muscle_groups.map((m) => t(`filters.muscle.${m}`)).join(' · ')}
        </AppText>
      </Section>

      <Section title={t('exercise.equipment')}>
        <AppText tone="muted">
          {exercise.equipment.map((e) => t(`filters.equipment.${e}`)).join(' · ')}
        </AppText>
      </Section>

      {easier ? <VariationLink label={t('exercise.easier')} exercise={easier} icon="arrow-down" /> : null}
      {harder ? <VariationLink label={t('exercise.harder')} exercise={harder} icon="arrow-up" /> : null}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {children}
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
  media: {
    aspectRatio: 16 / 10,
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  titleBlock: { gap: space.xs },
  safety: { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft },
  section: { gap: space.md },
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
