import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Chip } from '../../src/components/Chip';
import { Screen } from '../../src/components/Screen';
import { SimpleMarkdown } from '../../src/components/SimpleMarkdown';
import { useExercisesByIds, useLesson } from '../../src/db/queries';
import { space } from '../../src/theme/tokens';

export default function LessonScreen() {
  const { t } = useTranslation();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: lesson, isPending } = useLesson(slug);
  const { data: moves = [] } = useExercisesByIds(lesson?.exercise_ids ?? []);

  if (isPending) return <Screen>{null}</Screen>;
  if (!lesson) {
    return (
      <Screen>
        <AppText tone="muted">{t('learn.notFound')}</AppText>
      </Screen>
    );
  }

  return (
    <Screen>
      <AppText variant="caption" tone="accent">
        {t('learn.duration', { minutes: Math.round(lesson.duration_sec / 60) })}
      </AppText>
      <AppText variant="title" accessibilityRole="header">
        {lesson.title}
      </AppText>
      <SimpleMarkdown source={lesson.body_md} />
      {moves.length > 0 ? (
        <View style={styles.section}>
          <AppText variant="heading" accessibilityRole="header">
            {t('learn.relatedMoves')}
          </AppText>
          <View style={styles.chips}>
            {moves.map((m) => (
              <Chip
                key={m.id}
                label={m.name}
                selected={false}
                onToggle={() => router.push({ pathname: '/exercise/[slug]', params: { slug: m.slug } })}
              />
            ))}
          </View>
        </View>
      ) : null}
      <Card>
        <AppText tone="muted">{t('learn.quizSoon')}</AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
