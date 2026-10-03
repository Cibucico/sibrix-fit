import { contrastRatio } from '../contrast';
import { colors } from '../tokens';

// Every foreground/background pair the UI actually uses.
const PAIRS: [fg: keyof typeof colors, bg: keyof typeof colors][] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text', 'surfaceRaised'],
  ['textMuted', 'bg'],
  ['textMuted', 'surface'],
  ['textMuted', 'surfaceRaised'],
  ['textSubtle', 'bg'],
  ['textSubtle', 'surface'],
  ['onAccent', 'accent'],
  ['onAccent', 'accentPressed'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['accent', 'accentSoft'],
  ['danger', 'bg'],
  ['danger', 'dangerSoft'],
  ['onDanger', 'danger'],
  ['warning', 'warningSoft'],
  ['onAccent', 'warning'],
  ['text', 'warningSoft'],
  ['text', 'accentSoft'],
  ['success', 'bg'],
];

describe('design tokens contrast (WCAG AA)', () => {
  it.each(PAIRS)('%s on %s is at least 4.5:1', (fg, bg) => {
    expect(contrastRatio(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('computes the known black/white ratio', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });
});
