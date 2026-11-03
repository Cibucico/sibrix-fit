import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { colors, radius, space } from '../../theme/tokens';
import type { PlanCell } from './plan';

/** The whole programme at a glance: one row per week, a tile per training day. */
export function PlanGrid({ grid, title }: { grid: PlanCell[][]; title: string }) {
  const { t } = useTranslation();
  const cells = grid.flat();
  const done = cells.filter((c) => c.state === 'done').length;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <AppText variant="heading" accessibilityRole="header" style={styles.flex}>
          {title}
        </AppText>
        <AppText variant="label" tone="accent">
          {t('plan.progress', { done, total: cells.length })}
        </AppText>
      </View>
      <View style={styles.bar} accessibilityElementsHidden>
        <View style={[styles.barFill, { width: `${cells.length ? (done / cells.length) * 100 : 0}%` }]} />
      </View>
      {grid.map((week, w) => (
        <View
          key={w}
          style={styles.week}
          accessible
          accessibilityLabel={t('plan.weekLabel', { week: w + 1, done: week.filter((c) => c.state === 'done').length, total: week.length })}
        >
          <AppText variant="caption" tone="subtle" style={styles.weekLabel}>
            {t('plan.weekShort', { week: w + 1 })}
          </AppText>
          <View style={styles.days}>
            {week.map((c) => (
              <View key={c.day} style={[styles.cell, c.state === 'done' && styles.done, c.state === 'next' && styles.next]}>
                {c.state === 'done' ? (
                  <Ionicons name="checkmark" size={16} color={colors.onAccent} />
                ) : (
                  <AppText variant="caption" tone={c.state === 'next' ? 'accent' : 'subtle'}>
                    {c.day}
                  </AppText>
                )}
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  bar: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceRaised, overflow: 'hidden', marginBottom: space.xs },
  barFill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  week: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  weekLabel: { width: 32 },
  days: { flex: 1, flexDirection: 'row', gap: space.xs },
  cell: {
    flex: 1,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  done: { backgroundColor: colors.accent },
  next: { borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.accentSoft },
});
