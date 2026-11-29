export type FontScalePreset = 'standard' | 'large' | 'extraLarge';

export const FONT_SCALE_MULTIPLIERS: Record<FontScalePreset, number> = {
  standard: 1.0,
  large: 1.18,
  extraLarge: 1.36,
};

export const SOPAN_COLORS = {
  // Primary brand & surfaces — light watercolor pink & warm beige
  background: '#FDF5F3', // Soft watercolor blush-beige
  surface: '#FFFDFB', // Warm ivory-white card surface
  surfaceMuted: '#F5EAE4', // Warm beige surface
  surfaceTinted: '#FCECEB', // Delicate watercolor rose tint
  watercolorBlobPink: 'rgba(244, 194, 194, 0.28)',
  watercolorBlobBeige: 'rgba(235, 213, 195, 0.34)',

  // Typography (high-readability deep navy)
  navy: '#1D2238',
  navySecondary: '#4A4E69',
  textMuted: '#6D687A',

  // Primary accents — dusty watercolor rose & warm mauve
  teal: '#A44A5D',
  tealDark: '#823445',
  tealLight: '#F9E1E4',

  // Semantic
  safe: '#1D6F42',
  safeBg: '#E6F5EC',
  warning: '#B45309',
  warningBg: '#FEF3C7',
  danger: '#B91C1C',
  dangerBg: '#FEE2E2',

  // Borders & dividers
  border: '#EAD8D2',
  borderStrong: '#D7BFB7',

  // High contrast overrides
  highContrastBg: '#FFFFFF',
  highContrastText: '#09121F',
  highContrastBorder: '#14243B',
} as const;

export const SOPAN_SPACING = {
  xs: 6,
  sm: 12,
  md: 18,
  lg: 24,
  xl: 32,
  xxl: 44,
} as const;

export const SOPAN_RADII = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

export const MIN_TOUCH_TARGET = 56; // 56dp minimum for elderly accessibility

export function getScaledFontSize(baseSize: number, preset: FontScalePreset): number {
  return Math.round(baseSize * FONT_SCALE_MULTIPLIERS[preset]);
}
