/**
 * Sibrix Fit design tokens — the single source of truth for colour, spacing,
 * type, radii and motion. Dark-first. Every text/background pair used in the
 * app meets WCAG AA (checked in src/theme/__tests__/contrast.test.ts).
 */

export const colors = {
  bg: '#0B0D10',
  surface: '#15181E',
  surfaceRaised: '#1D2129',
  border: '#2C323C',
  text: '#F4F6F9',
  textMuted: '#A9B1BE',
  textSubtle: '#8A93A1',
  /** Energetic "volt" accent. Change here to re-skin the app. */
  accent: '#C6F432',
  accentPressed: '#A9D61F',
  onAccent: '#0B0D10',
  accentSoft: '#26301A',
  danger: '#FF7A7A',
  dangerSoft: '#3A1D1F',
  onDanger: '#0B0D10',
  warning: '#FFC857',
  warningSoft: '#3A3020',
  success: '#5BE38A',
  focus: '#7CC4FF',
} as const;

export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 20,
  pill: 999,
} as const;

/** Minimum tap target (dp). CLAUDE.md requires 48dp+. */
export const touch = {
  minTarget: 48,
  hitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
} as const;

export const type = {
  display: { fontSize: 34, lineHeight: 40, fontWeight: '800' },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '800' },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 25, fontWeight: '400' },
  bodyStrong: { fontSize: 17, lineHeight: 25, fontWeight: '700' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
} as const;

export type TypeVariant = keyof typeof type;

/** Reanimated spring / timing presets. */
export const motion = {
  press: { damping: 18, stiffness: 320, mass: 0.6 },
  enter: { damping: 20, stiffness: 180 },
  durationFast: 150,
  durationBase: 250,
  pressScale: 0.96,
} as const;

export const theme = { colors, space, radius, touch, type, motion } as const;
export type Theme = typeof theme;
