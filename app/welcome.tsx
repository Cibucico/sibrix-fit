import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText } from '../src/components/AppText';
import { Button } from '../src/components/Button';
import { Screen } from '../src/components/Screen';
import { STUDIO } from '../src/demo/characters';
import { ExerciseDemo } from '../src/demo/ExerciseDemo';
import { demoFor } from '../src/demo/moves';
import { useDemoGender, useWelcomeSeen } from '../src/features/settings/hooks';
import { colors, radius, space } from '../src/theme/tokens';

const POINTS = [
  { icon: 'body', key: 'learn' },
  { icon: 'trending-up', key: 'adapt' },
  { icon: 'cloud-offline', key: 'offline' },
] as const;

/** First launch: what Sibrix Fit is, then straight into the app. Setup happens later, from Today. */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  const { gender } = useDemoGender();
  const welcome = useWelcomeSeen();
  const demo = demoFor('bodyweight-squat');

  const enter = async (to: '/today' | '/profile') => {
    await welcome.markSeen();
    router.replace(to);
  };

  return (
    <Screen
      footer={
        <>
          <Button label={t('welcome.start')} onPress={() => void enter('/today')} />
          <Button variant="ghost" label={t('welcome.signIn')} onPress={() => void enter('/profile')} />
        </>
      }
    >
      <View style={styles.stage} accessible accessibilityRole="image" accessibilityLabel={t('welcome.stageLabel')}>
        {demo ? <ExerciseDemo demo={demo} gender={gender} /> : null}
      </View>
      <Animated.View entering={FadeInDown.springify().damping(18)} style={styles.copy}>
        <AppText variant="display" accessibilityRole="header">
          {t('welcome.title')}
        </AppText>
        <AppText tone="muted">{t('welcome.subtitle')}</AppText>
      </Animated.View>
      <View style={styles.points}>
        {POINTS.map((p, i) => (
          <Animated.View key={p.key} entering={FadeInDown.delay(120 + i * 80).springify().damping(18)} style={styles.point}>
            <View style={styles.icon}>
              <Ionicons name={p.icon} size={20} color={colors.onAccent} />
            </View>
            <AppText style={styles.flex}>{t(`welcome.points.${p.key}`)}</AppText>
          </Animated.View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stage: {
    height: 300,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: STUDIO.stageEdge,
    borderWidth: 1,
    borderColor: colors.border,
  },
  copy: { gap: space.sm },
  points: { gap: space.md },
  point: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
});
