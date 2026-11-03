import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Body, { type ExtendedBodyPart } from 'react-native-body-highlighter';

import { AppText } from '../../components/AppText';
import { STUDIO } from '../../demo/characters';
import { colors, space } from '../../theme/tokens';
import { useDemoGender } from '../settings/hooks';

/** Heat colours by level (1 stabilising → 3 main), the same reds the animated coach glows with. */
export const HEAT_COLORS = ['#8A5A3C', STUDIO.muscleSupport, STUDIO.muscleMain] as const;

/** Front and back body maps with the worked muscles lit up, plus a legend. */
export function MuscleMap({
  data,
  label,
  scale = 0.62,
  levels,
}: {
  data: readonly ExtendedBodyPart[];
  /** Screen-reader summary of what is highlighted. */
  label: string;
  scale?: number;
  /** Legend labels for levels 3, 2, 1 (defaults: main / supporting / stabilising). */
  levels?: readonly [string, string, string];
}) {
  const { t } = useTranslation();
  const { gender } = useDemoGender();
  return (
    <View style={styles.wrap}>
      <View style={styles.bodies} accessible accessibilityRole="image" accessibilityLabel={label}>
        {(['front', 'back'] as const).map((side) => (
          <View key={side} style={styles.side} importantForAccessibility="no-hide-descendants">
            <Body
              data={data}
              side={side}
              gender={gender}
              scale={scale}
              colors={HEAT_COLORS}
              border="none"
              defaultFill="#323944"
            />
            <AppText variant="caption" tone="muted">
              {t(`muscles.${side}`)}
            </AppText>
          </View>
        ))}
      </View>
      <View style={styles.legend} importantForAccessibility="no-hide-descendants">
        {([3, 2, 1] as const).map((level) => (
          <View key={level} style={styles.key}>
            <View style={[styles.swatch, { backgroundColor: HEAT_COLORS[level - 1] }]} />
            <AppText variant="caption" tone="muted">
              {levels ? levels[3 - level] : t(`muscles.level${level}`)}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md, alignItems: 'center' },
  bodies: { flexDirection: 'row', justifyContent: 'center', gap: space.lg },
  side: { alignItems: 'center', gap: space.xs },
  legend: { flexDirection: 'row', gap: space.lg, flexWrap: 'wrap', justifyContent: 'center' },
  key: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  swatch: { width: 12, height: 12, borderRadius: 6, borderWidth: 1, borderColor: colors.border },
});
