import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { feedback, type FeedbackKind } from '../theme/feedback';
import { motion, touch } from '../theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  haptic?: FeedbackKind | false;
};

/** Pressable with a springy press-in scale and haptics. Always ≥ 48dp tall. */
export function PressableScale({
  style,
  haptic = 'tap',
  onPressIn,
  onPress,
  disabled,
  ...rest
}: PressableScaleProps) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      hitSlop={touch.hitSlop}
      onPressIn={(e) => {
        scale.value = withSpring(motion.pressScale, motion.press);
        onPressIn?.(e);
      }}
      onPressOut={() => {
        scale.value = withSpring(1, motion.press);
      }}
      onPress={(e) => {
        if (haptic) feedback(haptic);
        onPress?.(e);
      }}
      style={[{ minHeight: touch.minTarget, opacity: disabled ? 0.45 : 1 }, style, animated]}
    />
  );
}
