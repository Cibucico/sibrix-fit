import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import type { Pattern } from '../../lib/schemas/content';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Placeholder artwork per movement pattern until real exercise media exists. */
export const PATTERN_ICON: Record<Pattern, IconName> = {
  push: 'arrow-up-circle',
  pull: 'arrow-down-circle',
  squat: 'chevron-down-circle',
  lunge: 'walk',
  hinge: 'git-commit',
  core: 'shield',
  carry: 'briefcase',
  conditioning: 'heart',
  isolation: 'barbell',
};
