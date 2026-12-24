// Theme-independent design tokens. Colors live in `themes.ts` and are read through `ThemeContext`.
// Sizes are in dp: a 1080p Android TV (e.g. NVIDIA SHIELD) lays out at roughly 960x540 dp.

export * from '@/theme/themes'
export * from '@/theme/ThemeContext'

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const

export const radii = {
  sm: 6,
  md: 10,
  lg: 14,
  pill: 999,
} as const

export const fontSize = {
  xs: 11,
  sm: 13,
  md: 15,
  lg: 18,
  xl: 24,
  xxl: 32,
  display: 56,
} as const

/** Focus geometry; the ring color is the active theme's `accent`. */
export const focus = {
  scale: 1.05,
  ringWidth: 4,
} as const

export const layout = {
  railCollapsed: 72,
  railExpanded: 220,
  screenPadding: spacing.xxl,
  posterWidth: 136,
  posterHeight: 204,
  posterGap: spacing.lg,
  catalogColumns: 6,
  /** Rows that must be fully visible on the Movies / TV Shows screens. */
  catalogRows: 2,
  alphabetRailWidth: 32,
} as const
