import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { Chip } from '../../src/components/Chip';
import { Screen } from '../../src/components/Screen';
import { SimpleMarkdown } from '../../src/components/SimpleMarkdown';
import { useExercisesByIds, useLesson } from '../../src/db/queries';
import { Quiz } from '../../src/features/learn/Quiz';
import { useLessonProgress, useSaveQuiz } from '../../src/features/progress/hooks';
import { space } from '../../src/theme/tokens';

export default function LessonScreen() {
  const { t } = useTranslation();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: lesson, isPending } = useLesson(slug);
  const { data: moves = [] } = useExercisesByIds(lesson?.exercise_ids ?? []);
  const { data: progress } = useLessonProgress();
  const saveQuiz = useSaveQuiz();
  const done = lesson ? progress?.byLesson.get(lesson.id) : undefined;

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
      {done ? (
        <Card>
          <AppText tone="accent">
            {t('learn.completed', { score: done.data.best_score, total: done.data.questions })}
          </AppText>
        </Card>
      ) : null}
      <Quiz
        key={lesson.id}
        quiz={lesson.quiz}
        onFinish={(score) =>
          saveQuiz.mutate({
            existing: done,
            result: {
              lesson_id: lesson.id,
              best_score: score,
              questions: lesson.quiz.length,
              completed_at: new Date().toISOString(),
            },
          })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
