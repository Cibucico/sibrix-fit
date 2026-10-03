import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Screen } from '../../src/components/Screen';
import { useProgramme, useProgrammeWorkout } from '../../src/db/queries';
import { ExerciseRow } from '../../src/features/library/ExerciseRow';
import { useActiveProgramme } from '../../src/features/profile/hooks';

export default function TodayScreen() {
  const { t } = useTranslation();
  const { data: enrolment } = useActiveProgramme();
  const programmeId = enrolment?.data.programme_id;
  const week = enrolment?.data.current_week ?? 1;
  const { data: programme } = useProgramme(programmeId);
  // Phase 1 previews day 1 of the current week; Phase 2 tracks the next session.
  const { data: workout } = useProgrammeWorkout(programmeId, week, 1);

  return (
    <Screen>
      <AppText variant="caption" tone="accent">
        {t('common.appName')}
      </AppText>
      <AppText variant="display" accessibilityRole="header">
        {t('today.greeting')}
      </AppText>

      {programme && workout ? (
        <>
          <Card>
            <AppText variant="caption" tone="accent">
              {t('today.nextWorkout')}
            </AppText>
            <AppText variant="heading">{workout.workout.name}</AppText>
            <AppText tone="muted">
              {programme.name} · {t('today.weekDay', { week, day: workout.workout.day_index })} ·{' '}
              {t('today.exerciseCount', { count: workout.items.length })}
            </AppText>
            <AppText variant="caption" tone="muted">
              {t('today.playerComingSoon')}
            </AppText>
          </Card>
          {workout.items.map(({ item, exercise }) => (
            <ExerciseRow key={item.id} exercise={exercise} />
          ))}
        </>
      ) : (
        <Card>
          <AppText variant="heading">{t('today.noProgramme')}</AppText>
          {/* Also the way back in for people who declined consent during onboarding. */}
          <Button label={t('today.finishSetup')} onPress={() => router.push('/onboarding')} />
          <Button
            variant="secondary"
            label={t('today.browseLibrary')}
            onPress={() => router.navigate('/library')}
          />
        </Card>
      )}
    </Screen>
  );
}
