import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { PressableScale } from '../../src/components/PressableScale';
import { Screen } from '../../src/components/Screen';
import { isLowReadiness, readinessScore, type ReadinessInput } from '../../src/engine';
import { useHasHealthConsent, useStartWorkout } from '../../src/features/workout/hooks';
import { colors, radius, space, touch } from '../../src/theme/tokens';

const LEVELS = [1, 2, 3, 4, 5] as const;
type Level = (typeof LEVELS)[number];
type Field = keyof ReadinessInput;
const FIELDS: { field: Field; levels: 'sleepLevels' | 'sorenessLevels' | 'energyLevels' }[] = [
  { field: 'sleep', levels: 'sleepLevels' },
  { field: 'soreness', levels: 'sorenessLevels' },
  { field: 'energy', levels: 'energyLevels' },
];

export default function CheckinScreen() {
  const { t } = useTranslation();
  const consent = useHasHealthConsent();
  const start = useStartWorkout();
  const [values, setValues] = useState<ReadinessInput>({ sleep: 3, soreness: 3, energy: 3 });
  const score = readinessScore(values);
  const low = isLowReadiness(values);

  const go = async (readiness: ReadinessInput | null) => {
    const started = await start.mutateAsync(readiness);
    if (started) router.replace({ pathname: '/workout/[id]', params: { id: started.workoutId } });
  };

  return (
    <Screen
      footer={
        <>
          <Button label={t('checkin.start')} loading={start.isPending} onPress={() => void go(values)} />
          <Button variant="ghost" label={t('checkin.skip')} disabled={start.isPending} onPress={() => void go(null)} />
        </>
      }
    >
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        onPress={() => router.back()}
        style={styles.back}
      >
        <Ionicons name="arrow-back" size={24} color={colors.text} />
      </PressableScale>
      <AppText variant="title" accessibilityRole="header">
        {t('checkin.title')}
      </AppText>
      <AppText tone="muted">{t('checkin.subtitle')}</AppText>

      {FIELDS.map(({ field, levels }) => (
        <View key={field} style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={t(`checkin.${field}`)}>
          <View style={styles.groupHeader}>
            <AppText variant="heading">{t(`checkin.${field}`)}</AppText>
            <AppText tone="accent" variant="label">
              {t(`checkin.${levels}.${values[field] as Level}`)}
            </AppText>
          </View>
          <View style={styles.row}>
            {LEVELS.map((v) => {
              const selected = values[field] === v;
              return (
                <PressableScale
                  key={v}
                  accessibilityRole="radio"
                  accessibilityLabel={t('checkin.valueLabel', { label: t(`checkin.${field}`), value: t(`checkin.${levels}.${v}`) })}
                  aria-checked={selected}
                  haptic="select"
                  onPress={() => setValues((s) => ({ ...s, [field]: v }))}
                  style={[styles.level, selected && styles.levelSelected]}
                >
                  <AppText variant="heading" tone={selected ? 'onAccent' : 'default'}>
                    {v}
                  </AppText>
                </PressableScale>
              );
            })}
          </View>
        </View>
      ))}

      <Card style={low ? styles.lowCard : undefined}>
        <AppText variant="heading" tone={low ? 'warning' : 'accent'} accessibilityLiveRegion="polite">
          {t('checkin.score', { score })}
        </AppText>
        <AppText>{low ? t('checkin.lowDay') : t('checkin.goodDay')}</AppText>
        {consent ? null : (
          <AppText variant="caption" tone="muted">
            {t('checkin.notStored')}
          </AppText>
        )}
      </Card>
      {start.isError ? (
        <AppText tone="danger" accessibilityRole="alert">
          {t('common.error')}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { width: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
  group: { gap: space.sm },
  groupHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  row: { flexDirection: 'row', gap: space.sm },
  level: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  lowCard: { backgroundColor: colors.warningSoft, borderColor: colors.warning },
});
