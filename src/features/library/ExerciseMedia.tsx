import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '../../components/AppText';
import type { Pattern } from '../../lib/schemas/content';
import { colors, radius, space } from '../../theme/tokens';
import { PATTERN_ICON } from './patternIcon';

/**
 * Exercise video area. Real clips are not filmed yet, so this loops a gentle
 * pulse on the movement's icon (and stays still if the user prefers reduced motion).
 */
export function ExerciseMedia({ pattern, height = 200 }: { pattern: Pattern; height?: number }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!reduced) pulse.set(withRepeat(withTiming(1.12, { duration: 900 }), -1, true));
  }, [pulse, reduced]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.get() }] }));

  return (
    <View
      style={[styles.media, { height }]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('exercise.mediaPlaceholder')}
    >
      <Animated.View style={style}>
        <Ionicons name={PATTERN_ICON[pattern]} size={72} color={colors.accent} />
      </Animated.View>
      <AppText variant="caption" tone="muted">
        {t('exercise.mediaPlaceholder')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  media: {
    borderRadius: radius.lg,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
});
