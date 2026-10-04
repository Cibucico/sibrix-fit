import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { ExerciseRow } from '../../src/features/library/ExerciseRow';
import { useActiveProgramme } from '../../src/features/profile/hooks';
import { useInProgressWorkout, useTodayPlan } from '../../src/features/workout/hooks';

export default function TodayScreen() {
  const { t } = useTranslation();
  const { data: enrolment } = useActiveProgramme();
  const { data: today } = useTodayPlan();
  const { data: inProgress } = useInProgressWorkout();

  return (
    <Screen>
      <AppText variant="caption" tone="accent">
        {t('common.appName')}
      </AppText>
      <AppText variant="display" accessibilityRole="header">
        {t('today.greeting')}
      </AppText>

      {inProgress ? (
        <Card>
          <AppText variant="heading">{t('today.inProgress')}</AppText>
          <Button
            label={t('today.resume')}
            onPress={() => router.push({ pathname: '/workout/[id]', params: { id: inProgress.id } })}
          />
        </Card>
      ) : null}

      <Card>
        <AppText variant="heading">{t('coach.open')}</AppText>
        <AppText tone="muted">{t('coach.openHint')}</AppText>
        <Button variant="secondary" label={t('coach.open')} onPress={() => router.push('/coach')} />
      </Card>

      {today ? (
        <>
          <Card>
            <AppText variant="caption" tone="accent">
              {t('today.nextWorkout')}
            </AppText>
            <AppText variant="heading">{today.day.name}</AppText>
            <AppText tone="muted">
              {today.programme.name} · {t('today.weekDay', { week: today.day.week, day: today.day.day_index })} ·{' '}
              {t('today.exerciseCount', { count: today.items.length })}
            </AppText>
            {inProgress ? null : (
              <Button label={t('today.start')} onPress={() => router.push('/workout/checkin')} />
            )}
          </Card>
          {today.items.map((item) => (
            <ExerciseRow key={item.slotExerciseId} exercise={item.exercise} />
          ))}
        </>
      ) : (
        <Card>
          <AppText variant="heading">
            {enrolment === null ? t('today.noProgramme') : t('today.programmeDone')}
          </AppText>
          {/* Also the way back in for people who declined consent during onboarding. */}
          <Button label={t('today.finishSetup')} onPress={() => router.push('/onboarding')} />
          <Button variant="secondary" label={t('today.browseLibrary')} onPress={() => router.navigate('/library')} />
        </Card>
      )}
    </Screen>
  );
}
