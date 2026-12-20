// Midnight Amethyst design tokens.
// Sizes are in dp: a 1080p Android TV (e.g. NVIDIA SHIELD) lays out at roughly 960x540 dp.

export const colors = {
  canvas: '#0c0a12',
  card: '#161224',
  cardRaised: '#1d1830',
  border: '#2e244d',
  text: '#f8fafc',
  textMuted: '#94a3b8',
  textDim: '#64748b',
  gold: '#f59e0b',
  goldBright: '#fbbf24',
  plum: '#a855f7',
  success: '#34d399',
  danger: '#f43f5e',
  overlay: 'rgba(12, 10, 18, 0.82)',
} as const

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

export const focus = {
  scale: 1.05,
  ringWidth: 4,
  ringColor: colors.goldBright,
} as const

export const layout = {
  railCollapsed: 72,
  railExpanded: 220,
  screenPadding: spacing.xxl,
  posterWidth: 136,
  posterHeight: 204,
  posterGap: spacing.lg,
  /** 1080p Android TV catalogs use a 5-column poster grid. */
  catalogColumns: 5,
} as const
