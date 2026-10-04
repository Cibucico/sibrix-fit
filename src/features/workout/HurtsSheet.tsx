import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import type { EngineExercise } from '../../engine';
import { colors, radius, space } from '../../theme/tokens';

type Props = {
  visible: boolean;
  swap: EngineExercise | null;
  onSwap: () => void;
  onSkip: () => void;
  onEnd: () => void;
  onCancel: () => void;
};

/**
 * Safety sheet behind the always-visible "This hurts" button: the exercise is
 * already stopped when it opens. Offers a safer swap, skipping, or ending, and
 * tells the user to see a physio or doctor.
 */
export function HurtsSheet({ visible, swap, onSwap, onSkip, onEnd, onCancel }: Props) {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <Ionicons name="medkit" size={32} color={colors.danger} />
              <AppText variant="title" accessibilityRole="header" style={styles.flex}>
                {t('hurts.title')}
              </AppText>
            </View>
            <AppText>{t('hurts.body')}</AppText>
            <View style={styles.urgent} accessibilityRole="alert">
              <AppText variant="bodyStrong" tone="danger">
                {t('hurts.urgent')}
              </AppText>
            </View>
            {swap ? <Button label={t('hurts.tryInstead', { name: swap.name })} onPress={onSwap} /> : null}
            <Button variant="secondary" label={t('hurts.skip')} onPress={onSkip} />
            <Button variant="danger" label={t('hurts.end')} onPress={onEnd} />
            <Button variant="ghost" label={t('hurts.cancel')} onPress={onCancel} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    maxHeight: '90%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: 1,
    borderColor: colors.border,
  },
  content: { padding: space.xl, gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1 },
  urgent: { padding: space.md, borderRadius: radius.md, backgroundColor: colors.dangerSoft },
});
