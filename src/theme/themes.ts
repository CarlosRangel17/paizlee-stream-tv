// Swappable color themes. Screens read these through `useTheme()` / `themedStyles()`; sizes,
// spacing and focus geometry are theme-independent and live in `@/theme`.

export interface ThemeColors {
  /** Base app background. */
  canvas: string
  /** Elevated surfaces: cards, panels, left rail. */
  surface: string
  surfaceRaised: string
  /** Subtle borders and dividers. */
  border: string
  /** Primary accent and the D-pad focus ring. */
  accent: string
  /** Text and icons drawn on top of `accent`. */
  onAccent: string
  /** Secondary accent: highlights and badges. */
  secondary: string
  /** Crisp white for highlights on top of dark surfaces. */
  highlight: string
  progress: string
  text: string
  textMuted: string
  textDim: string
  success: string
  danger: string
  /** Scrim behind modals. */
  overlay: string
  /** Scrim behind the player controls. */
  osdScrim: string
  /** Letterbox color behind video. */
  video: string
  shadow: string
}

export type ThemeId = 'midnight-amethyst' | 'hyperspace-cyan'

export interface AppTheme {
  id: ThemeId
  name: string
  description: string
  colors: ThemeColors
}

/** `#rrggbb` plus an alpha in 0..1, as an `rgba()` string. */
export function withAlpha(hex: string, alpha: number): string {
  const value = Number.parseInt(hex.slice(1), 16)
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`
}

const shared = {
  textDim: '#64748b',
  success: '#34d399',
  danger: '#f43f5e',
  highlight: '#ffffff',
  video: '#000000',
  shadow: '#000000',
} as const

export const THEMES: Record<ThemeId, AppTheme> = {
  'midnight-amethyst': {
    id: 'midnight-amethyst',
    name: 'Midnight Amethyst',
    description: 'Deep violet canvas with metallic gold focus',
    colors: {
      ...shared,
      canvas: '#0c0a12',
      surface: '#161224',
      surfaceRaised: '#1d1830',
      border: '#2e1065',
      accent: '#fbbf24',
      onAccent: '#0c0a12',
      secondary: '#a855f7',
      progress: '#a855f7',
      text: '#f8fafc',
      textMuted: '#94a3b8',
      overlay: withAlpha('#0c0a12', 0.82),
      osdScrim: withAlpha('#0c0a12', 0.42),
    },
  },
  'hyperspace-cyan': {
    id: 'hyperspace-cyan',
    name: 'Hyperspace Cyan',
    description: 'Obsidian black with electric cyan focus',
    colors: {
      ...shared,
      canvas: '#000000',
      surface: '#0B111A',
      surfaceRaised: '#131c29',
      border: '#1E293B',
      accent: '#06B6D4',
      onAccent: '#000000',
      secondary: '#38BDF8',
      progress: '#38BDF8',
      text: '#FFFFFF',
      textMuted: '#94a3b8',
      overlay: withAlpha('#000000', 0.82),
      osdScrim: withAlpha('#000000', 0.45),
    },
  },
}

export const THEME_LIST: AppTheme[] = [THEMES['midnight-amethyst'], THEMES['hyperspace-cyan']]

export const DEFAULT_THEME_ID: ThemeId = 'midnight-amethyst'

export const isThemeId = (v: unknown): v is ThemeId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(THEMES, v)
