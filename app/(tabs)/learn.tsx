import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { PressableScale } from '../../src/components/PressableScale';
import { Screen } from '../../src/components/Screen';
import { useLessons } from '../../src/db/queries';
import { useLessonProgress } from '../../src/features/progress/hooks';
import { colors, radius, space } from '../../src/theme/tokens';

export default function LearnScreen() {
  const { t } = useTranslation();
  const { data: lessons = [] } = useLessons();
  const { data: progress } = useLessonProgress();
  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {t('learn.title')}
      </AppText>
      <AppText tone="muted">{t('learn.subtitle')}</AppText>
      {lessons.map((lesson) => (
        <PressableScale
          key={lesson.id}
          accessibilityRole="button"
          accessibilityLabel={lesson.title}
          accessibilityHint={lesson.summary}
          onPress={() => router.push({ pathname: '/lesson/[slug]', params: { slug: lesson.slug } })}
          style={styles.card}
        >
          <View style={styles.badge}>
            <AppText variant="label" tone="onAccent">
              {lesson.position}
            </AppText>
          </View>
          <View style={styles.text}>
            <AppText variant="bodyStrong">{lesson.title}</AppText>
            <AppText variant="caption" tone="muted">
              {lesson.summary}
            </AppText>
            <AppText variant="caption" tone="accent">
              {progress?.byLesson.get(lesson.id)
                ? t('learn.completed', {
                    score: progress.byLesson.get(lesson.id)!.data.best_score,
                    total: progress.byLesson.get(lesson.id)!.data.questions,
                  })
                : t('learn.duration', { minutes: Math.round(lesson.duration_sec / 60) })}
            </AppText>
          </View>
          <Ionicons
            name={progress?.byLesson.has(lesson.id) ? 'checkmark-circle' : 'chevron-forward'}
            size={22}
            color={progress?.byLesson.has(lesson.id) ? colors.accent : colors.textSubtle}
          />
        </PressableScale>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: space.xxs },
});
