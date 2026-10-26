import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '../../src/components/AppText';
import { Button } from '../../src/components/Button';
import { PressableScale } from '../../src/components/PressableScale';
import { useExercise } from '../../src/db/queries';
import { FormCoachCamera } from '../../src/features/formCoach/FormCoachCamera';
import { useFormCoachAvailability, useFormCoachResult } from '../../src/features/formCoach/useFormCoach';
import { stopVoice } from '../../src/features/workout/voice';
import { isPoseMove } from '../../src/pose/moves';
import { colors, space, touch } from '../../src/theme/tokens';

export default function FormCoachScreen() {
  const { t } = useTranslation();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: exercise } = useExercise(slug);
  const availability = useFormCoachAvailability();
  const setResult = useFormCoachResult((s) => s.set);
  const [tooSlow, setTooSlow] = useState(false);

  const close = () => {
    stopVoice();
    router.back();
  };

  const blocked = !availability.available || tooSlow || !isPoseMove(slug);
  const reason = tooSlow ? 'tooSlow' : availability.available ? 'unsupported' : availability.reason;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <PressableScale accessibilityRole="button" accessibilityLabel={t('common.back')} onPress={close} style={styles.icon}>
          <Ionicons name="close" size={28} color={colors.text} />
        </PressableScale>
        <AppText variant="heading" style={styles.flex}>
          {t('pose.title')}
        </AppText>
        <AppText variant="caption" tone="accent">
          {t('pose.beta')}
        </AppText>
      </View>
      {blocked || !exercise ? (
        <View style={styles.fallback}>
          <AppText variant="heading">{t('pose.fallbackTitle')}</AppText>
          <AppText tone="muted">{t(`pose.reasons.${reason}`)}</AppText>
          <Button label={t('pose.backToManual')} onPress={close} />
        </View>
      ) : (
        <FormCoachCamera
          move={slug}
          exerciseName={exercise.name}
          onUnavailable={() => setTooSlow(true)}
          onDone={(r) => {
            setResult({ exerciseId: exercise.id, ...r });
            close();
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.sm },
  icon: { width: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  fallback: { flex: 1, padding: space.xl, gap: space.lg, justifyContent: 'center' },
});
