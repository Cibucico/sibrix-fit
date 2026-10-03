import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { colors, radius, space } from '../theme/tokens';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** 'radio' = pick one, 'checkbox' = pick many. Drives screen-reader role and icon. */
  kind?: 'radio' | 'checkbox';
};

/** Large, full-width choice used in onboarding. */
export function OptionCard({ label, selected, onPress, kind = 'radio' }: Props) {
  const icon =
    kind === 'radio'
      ? selected ? 'radio-button-on' : 'radio-button-off'
      : selected ? 'checkbox' : 'square-outline';
  return (
    <PressableScale
      accessibilityRole={kind}
      accessibilityLabel={label}
      aria-checked={selected}
      haptic="select"
      onPress={onPress}
      style={[styles.card, selected && styles.selected]}
    >
      <View style={styles.text}>
        <AppText variant="bodyStrong">{label}</AppText>
      </View>
      <Ionicons name={icon} size={24} color={selected ? colors.accent : colors.textMuted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 64,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  text: { flex: 1 },
});
