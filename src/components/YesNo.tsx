import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { colors, radius, space } from '../theme/tokens';
import { AppText } from './AppText';
import { PressableScale } from './PressableScale';

type Props = {
  question: string;
  value: boolean | undefined;
  onChange: (value: boolean) => void;
};

/** A question with explicit Yes / No buttons (no default answer). */
export function YesNo({ question, value, onChange }: Props) {
  const { t } = useTranslation();
  const option = (answer: boolean, label: string) => {
    const selected = value === answer;
    return (
      <PressableScale
        accessibilityRole="radio"
        accessibilityLabel={`${label}: ${question}`}
        aria-checked={selected}
        haptic="select"
        onPress={() => onChange(answer)}
        style={[
          styles.option,
          selected && (answer ? styles.selectedYes : styles.selectedNo),
        ]}
      >
        <AppText variant="bodyStrong" tone={selected ? 'onAccent' : 'default'}>
          {label}
        </AppText>
      </PressableScale>
    );
  };

  return (
    <View style={styles.container} accessibilityRole="radiogroup">
      <AppText>{question}</AppText>
      <View style={styles.row}>
        {option(false, t('common.no'))}
        {option(true, t('common.yes'))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', gap: space.sm },
  option: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceRaised,
  },
  selectedNo: { backgroundColor: colors.accent, borderColor: colors.accent },
  selectedYes: { backgroundColor: colors.warning, borderColor: colors.warning },
});
