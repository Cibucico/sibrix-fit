import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { PressableScale } from '../../components/PressableScale';
import { Stepper } from '../../components/Stepper';
import { BAR_KG, MAX_PLATES, PLATES } from '../../demo/rig';
import { colors, radius, space, touch } from '../../theme/tokens';

/** Total on the bar: the bar plus a pair of every plate. */
export function barTotal(plates: readonly number[]) {
  return BAR_KG + 2 * plates.reduce((sum, kg) => sum + kg, 0);
}

/** Load plates in pairs; the heaviest always sit nearest the body, like a real bar. */
export function addPlate(plates: readonly number[], kg: number): number[] {
  if (plates.length >= MAX_PLATES) return [...plates];
  return [...plates, kg].sort((a, b) => b - a);
}

/** The barbell loader: tap a plate to add a pair, watch the coach lift it. */
export function BarbellLoader({ plates, onChange }: { plates: readonly number[]; onChange: (plates: number[]) => void }) {
  const { t } = useTranslation();
  const perSide = plates.reduce((sum, kg) => sum + kg, 0);
  const full = plates.length >= MAX_PLATES;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <AppText variant="label" tone="muted">
            {t('load.title')}
          </AppText>
          <AppText style={styles.total} accessibilityLiveRegion="polite">
            {t('load.total', { kg: barTotal(plates) })}
          </AppText>
          <AppText variant="caption" tone="muted">
            {t('load.breakdown', { bar: BAR_KG, side: perSide })}
          </AppText>
        </View>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('load.removeLast')}
          disabled={plates.length === 0}
          onPress={() => onChange(plates.slice(0, -1))}
          style={[styles.iconButton, plates.length === 0 && styles.disabled]}
        >
          <Ionicons name="remove" size={22} color={colors.text} />
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('load.barOnly')}
          disabled={plates.length === 0}
          onPress={() => onChange([])}
          style={[styles.iconButton, plates.length === 0 && styles.disabled]}
        >
          <Ionicons name="refresh" size={20} color={colors.text} />
        </PressableScale>
      </View>
      <View style={styles.plates}>
        {PLATES.filter((p) => p.kg >= 2.5).map((p) => (
          <PressableScale
            key={p.kg}
            accessibilityRole="button"
            accessibilityLabel={t('load.addPlate', { kg: p.kg })}
            disabled={full}
            haptic="select"
            onPress={() => onChange(addPlate(plates, p.kg))}
            style={[styles.plate, full && styles.disabled]}
          >
            <View style={[styles.disc, { backgroundColor: p.color, width: 10 + p.r * 0.7, height: 10 + p.r * 0.7 }]} />
            <AppText variant="caption">{`+${p.kg}`}</AppText>
          </PressableScale>
        ))}
      </View>
      {full ? (
        <AppText variant="caption" tone="warning">
          {t('load.max')}
        </AppText>
      ) : null}
    </View>
  );
}

/** Dumbbells: weight per hand. */
export function DumbbellLoader({ kg, onChange }: { kg: number; onChange: (kg: number) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.card}>
      <Stepper label={t('load.perHand')} value={kg} step={2} min={2} max={50} format={(v) => t('load.total', { kg: v })} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  total: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: colors.text },
  iconButton: {
    width: touch.minTarget,
    height: touch.minTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  disabled: { opacity: 0.4 },
  plates: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  plate: {
    minWidth: touch.minTarget + 8,
    minHeight: touch.minTarget + 16,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xxs,
  },
  disc: { borderRadius: 999, borderWidth: 2, borderColor: colors.bg },
});
