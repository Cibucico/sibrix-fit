import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { colors, radius, space, touch } from '../theme/tokens';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

type Props = {
  label: string;
  value: number;
  step: number;
  min: number;
  max: number;
  format?: (v: number) => string;
  onChange: (value: number) => void;
};

/** Big +/− control for logging reps, seconds and weight with sweaty hands. */
export function Stepper({ label, value, step, min, max, format = String, onChange }: Props) {
  const { t } = useTranslation();
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return (
    <View style={styles.wrap}>
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <View style={styles.row}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('workout.decrease', { what: label })}
          disabled={value <= min}
          onPress={() => set(value - step)}
          style={styles.button}
        >
          <Ionicons name="remove" size={28} color={colors.text} />
        </PressableScale>
        <AppText
          variant="display"
          style={styles.value}
          accessibilityRole="adjustable"
          accessibilityLabel={`${label}: ${format(value)}`}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === 'increment' ? step : -step))}
        >
          {format(value)}
        </AppText>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('workout.increase', { what: label })}
          disabled={value >= max}
          onPress={() => set(value + step)}
          style={styles.button}
        >
          <Ionicons name="add" size={28} color={colors.text} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: space.xs, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  button: {
    width: touch.minTarget + 8,
    height: touch.minTarget + 8,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { minWidth: 72, textAlign: 'center' },
});
