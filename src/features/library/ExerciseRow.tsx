import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { PressableScale } from '../../components/PressableScale';
import type { Exercise } from '../../lib/schemas/content';
import { colors, radius, space } from '../../theme/tokens';
import { PATTERN_ICON } from './patternIcon';

/** One library result. Memoised: the list re-renders on every keystroke. */
type RowExercise = Pick<Exercise, 'slug' | 'name' | 'pattern' | 'level'> & {
  muscle_groups: readonly Exercise['muscle_groups'][number][];
};

export const ExerciseRow = memo(function ExerciseRow({ exercise }: { exercise: RowExercise }) {
  const { t } = useTranslation();
  const muscles = exercise.muscle_groups.map((m) => t(`filters.muscle.${m}`)).join(' · ');
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t('exercise.openExercise', { name: exercise.name })}
      accessibilityHint={muscles}
      onPress={() => router.push({ pathname: '/exercise/[slug]', params: { slug: exercise.slug } })}
      style={styles.row}
    >
      <View style={styles.thumb}>
        <Ionicons name={PATTERN_ICON[exercise.pattern]} size={26} color={colors.accent} />
      </View>
      <View style={styles.text}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {exercise.name}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {t(`filters.level.${exercise.level}`)} · {muscles}
        </AppText>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textSubtle} />
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingHorizontal: space.lg,
    minHeight: 72,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: space.xxs },
});
