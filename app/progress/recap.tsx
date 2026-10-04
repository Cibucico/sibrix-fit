import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { AppText } from '../../src/components/AppText';
import { Card } from '../../src/components/Card';
import { PressableScale } from '../../src/components/PressableScale';
import { Screen } from '../../src/components/Screen';
import type { EngineExercise } from '../../src/engine';
import { localDate } from '../../src/features/onboarding/logic';
import { useProgressData } from '../../src/features/progress/hooks';
import { monthlyRecap } from '../../src/features/progress/logic';
import { colors, radius, space, touch } from '../../src/theme/tokens';

const localDateOf = (iso: string) => localDate(new Date(iso));

function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return d.toISOString().slice(0, 7);
}

export default function RecapScreen() {
  const { t, i18n } = useTranslation();
  const { data } = useProgressData();
  const thisMonth = localDate(new Date()).slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  if (!data) return <Screen>{null}</Screen>;

  const r = monthlyRecap({
    month,
    workouts: data.workouts,
    sets: data.sets,
    exercises: data.exercises as Map<string, EngineExercise>,
    localDateOf,
  });
  const monthName = new Date(`${month}-15T12:00:00`).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric' });

  return (
    <Screen>
      <View style={styles.nav}>
        <PressableScale accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={() => router.back()} style={styles.iconButton}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </PressableScale>
        <View style={styles.flex} />
        <PressableScale accessibilityRole="button" accessibilityLabel={t('recap.previous')} onPress={() => setMonth((m) => shiftMonth(m, -1))} style={styles.iconButton}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('recap.next')}
          disabled={month >= thisMonth}
          onPress={() => setMonth((m) => shiftMonth(m, 1))}
          style={styles.iconButton}
        >
          <Ionicons name="chevron-forward" size={24} color={colors.text} />
        </PressableScale>
      </View>

      <AppText variant="display" accessibilityRole="header">
        {t('recap.title', { month: monthName })}
      </AppText>

      {r.workouts === 0 ? (
        <Card>
          <AppText tone="muted">{t('recap.empty')}</AppText>
        </Card>
      ) : (
        <>
          <Animated.View key={month} entering={ZoomIn.springify().damping(14)} style={styles.hero}>
            <AppText style={styles.big} accessibilityLabel={`${t('recap.workouts')}: ${r.workouts}`}>
              {r.workouts}
            </AppText>
            <AppText variant="heading" tone="onAccent">
              {t('recap.workouts')}
            </AppText>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(150)} style={styles.grid}>
            <Tile value={r.minutes} label={t('recap.minutes')} />
            <Tile value={r.sets} label={t('recap.sets')} />
            <Tile value={r.activeDays} label={t('recap.activeDays')} />
            <Tile value={r.tonnageKg} label={t('recap.tonnage')} />
          </Animated.View>
          {r.favourite ? (
            <Card>
              <AppText variant="heading">{t('recap.favourite', { name: r.favourite })}</AppText>
              <AppText tone="muted">{t('recap.great')}</AppText>
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Tile({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="title" tone="accent">
        {value}
      </AppText>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  iconButton: { width: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
  hero: {
    alignItems: 'center',
    paddingVertical: space.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
  },
  big: { fontSize: 96, lineHeight: 104, fontWeight: '800', color: colors.onAccent },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: {
    flexBasis: '45%',
    flexGrow: 1,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
