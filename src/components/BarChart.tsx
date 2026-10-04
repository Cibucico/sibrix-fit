import { StyleSheet, View } from 'react-native';

import { colors, radius, space } from '../theme/tokens';
import { AppText } from './AppText';

export type Bar = { key: string; value: number; label: string; a11y: string };

type Props = {
  bars: readonly Bar[];
  height?: number;
  /** Bars at or below this are drawn from here instead of zero (e.g. body weight). */
  baseline?: number;
  highlightLast?: boolean;
};

/**
 * A tiny bar chart drawn with plain Views: no chart library, so it stays
 * light on low-end Android. Each bar announces its own value to screen readers.
 */
export function BarChart({ bars, height = 120, baseline = 0, highlightLast = true }: Props) {
  const max = Math.max(baseline + 1, ...bars.map((b) => b.value));
  return (
    <View style={[styles.row, { height: height + 28 }]}>
      {bars.map((b, i) => {
        const frac = Math.max(0, (b.value - baseline) / (max - baseline));
        const last = highlightLast && i === bars.length - 1;
        return (
          <View key={b.key} style={styles.col} accessible accessibilityLabel={b.a11y}>
            <View style={[styles.track, { height }]}>
              <View
                style={[
                  styles.bar,
                  { height: Math.max(b.value > baseline ? 4 : 0, frac * height) },
                  last ? styles.barLast : null,
                ]}
              />
            </View>
            <AppText variant="caption" tone="subtle" numberOfLines={1}>
              {b.label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  col: { flex: 1, alignItems: 'center', gap: space.xs },
  track: { width: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: radius.sm, backgroundColor: colors.border },
  barLast: { backgroundColor: colors.accent },
});
