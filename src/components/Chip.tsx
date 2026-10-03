import { StyleSheet } from 'react-native';

import { colors, radius, space } from '../theme/tokens';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

type Props = {
  label: string;
  selected: boolean;
  onToggle: () => void;
};

/** Toggleable filter / multi-choice chip. 48dp tall for easy tapping. */
export function Chip({ label, selected, onToggle }: Props) {
  return (
    <PressableScale
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      haptic="select"
      onPress={onToggle}
      style={[styles.chip, selected && styles.selected]}
    >
      <AppText variant="label" tone={selected ? 'onAccent' : 'default'}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: { backgroundColor: colors.accent, borderColor: colors.accent },
});
