import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { OptionCard } from '../../components/OptionCard';
import type { Lesson } from '../../lib/schemas/content';
import { feedback } from '../../theme/feedback';
import { colors, space } from '../../theme/tokens';
import { scoreQuiz } from '../progress/logic';

type Props = {
  quiz: Lesson['quiz'];
  /** Called with the score when the user checks their answers. */
  onFinish: (score: number) => void;
};

/** Three quick questions after a lesson; shows what was right and why. */
export function Quiz({ quiz, onFinish }: Props) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<(number | null)[]>(() => quiz.map(() => null));
  const [checked, setChecked] = useState(false);
  const score = scoreQuiz(answers, quiz.map((q) => q.answer));
  const complete = answers.every((a) => a !== null);

  return (
    <View style={styles.wrap}>
      <AppText variant="heading" accessibilityRole="header">
        {t('learn.quiz')}
      </AppText>
      {quiz.map((q, qi) => (
        <Card key={qi}>
          <AppText variant="caption" tone="accent">
            {t('learn.question', { current: qi + 1, total: quiz.length })}
          </AppText>
          <AppText variant="bodyStrong">{q.question}</AppText>
          <View style={styles.options} accessibilityRole="radiogroup">
            {q.options.map((opt, oi) => (
              <OptionCard
                key={oi}
                label={opt}
                selected={answers[qi] === oi}
                onPress={() => {
                  if (checked) return;
                  setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)));
                }}
              />
            ))}
          </View>
          {checked ? (
            <View style={styles.result} accessibilityLiveRegion="polite">
              <Ionicons
                name={answers[qi] === q.answer ? 'checkmark-circle' : 'close-circle'}
                size={22}
                color={answers[qi] === q.answer ? colors.success : colors.danger}
              />
              <AppText style={styles.flex} tone={answers[qi] === q.answer ? 'accent' : 'danger'}>
                {answers[qi] === q.answer ? t('learn.correct') : t('learn.wrong', { answer: q.options[q.answer] ?? '' })}
              </AppText>
            </View>
          ) : null}
        </Card>
      ))}

      {checked ? (
        <Animated.View entering={ZoomIn.springify().damping(14)}>
          <Card style={styles.scoreCard}>
            <AppText variant="title" tone="accent" accessibilityRole="alert">
              {t('learn.score', { score, total: quiz.length })}
            </AppText>
            {score === quiz.length ? <AppText>{t('learn.perfect')}</AppText> : null}
            <Button
              variant="secondary"
              label={t('learn.retry')}
              onPress={() => {
                setChecked(false);
                setAnswers(quiz.map(() => null));
              }}
            />
          </Card>
        </Animated.View>
      ) : (
        <>
          {!complete ? (
            <AppText variant="caption" tone="muted">
              {t('learn.answerAll')}
            </AppText>
          ) : null}
          <Button
            label={t('learn.check')}
            disabled={!complete}
            onPress={() => {
              setChecked(true);
              feedback(score === quiz.length ? 'success' : 'tap');
              onFinish(score);
            }}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  options: { gap: space.sm },
  result: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  flex: { flex: 1 },
  scoreCard: { alignItems: 'flex-start', backgroundColor: colors.accentSoft, borderColor: colors.accentSoft },
});
