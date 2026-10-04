import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { PressableScale } from '../../components/PressableScale';
import { colors, radius, space } from '../../theme/tokens';

const RPES = [6, 7, 8, 9, 10] as const;

/** "How hard was that?" — RPE 6–10, each explained as reps left in the tank. */
export function RpePicker({ value, onChange }: { value: number | null; onChange: (rpe: number) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t('workout.rpe')}>
      <AppText variant="label" tone="muted">
        {t('workout.rpe')}
      </AppText>
      <View style={styles.row}>
        {RPES.map((r) => {
          const selected = value === r;
          return (
            <PressableScale
              key={r}
              accessibilityRole="radio"
              accessibilityLabel={`${r}: ${t(`workout.rpeLevels.${r}`)}`}
              aria-checked={selected}
              haptic="select"
              onPress={() => onChange(r)}
              style={[styles.option, selected && styles.selected]}
            >
              <AppText variant="heading" tone={selected ? 'onAccent' : 'default'}>
                {r}
              </AppText>
            </PressableScale>
          );
        })}
      </View>
      {value ? (
        <AppText variant="caption" tone="accent" accessibilityLiveRegion="polite">
          {t(`workout.rpeLevels.${value as (typeof RPES)[number]}`)}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  option: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: colors.accent, borderColor: colors.accent },
});
