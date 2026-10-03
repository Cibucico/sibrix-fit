import { Text, type TextProps } from 'react-native';

import { colors, type TypeVariant, type as typeScale } from '../theme/tokens';

type Tone = 'default' | 'muted' | 'subtle' | 'accent' | 'danger' | 'onAccent' | 'warning';

const toneColor: Record<Tone, string> = {
  default: colors.text,
  muted: colors.textMuted,
  subtle: colors.textSubtle,
  accent: colors.accent,
  danger: colors.danger,
  onAccent: colors.onAccent,
  warning: colors.warning,
};

export type AppTextProps = TextProps & { variant?: TypeVariant; tone?: Tone };

/** All app text. Respects the user's font scaling (allowFontScaling defaults on). */
export function AppText({ variant = 'body', tone = 'default', style, ...rest }: AppTextProps) {
  return (
    <Text
      {...rest}
      style={[typeScale[variant], { color: toneColor[tone] }, style]}
      maxFontSizeMultiplier={1.6}
    />
  );
}
