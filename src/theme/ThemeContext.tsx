import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import * as SystemUI from 'expo-system-ui'
import { STORAGE_KEYS, readJson, writeJson } from '@/services/storage'
import { DEFAULT_THEME_ID, THEMES, isThemeId, type AppTheme, type ThemeColors, type ThemeId } from '@/theme/themes'

interface ThemeValue {
  theme: AppTheme
  /** False until the saved choice has been read, so the splash can stay up. */
  ready: boolean
  setTheme: (id: ThemeId) => void
}

const ThemeContext = createContext<ThemeValue>({
  theme: THEMES[DEFAULT_THEME_ID],
  ready: false,
  setTheme: () => undefined,
})

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeId] = useState<ThemeId>(DEFAULT_THEME_ID)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    void readJson(STORAGE_KEYS.theme, isThemeId).then((saved) => {
      if (cancelled) return
      if (saved) setThemeId(saved)
      setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const theme = THEMES[themeId]

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.colors.canvas)
  }, [theme])

  const setTheme = useCallback((id: ThemeId) => {
    setThemeId(id)
    void writeJson(STORAGE_KEYS.theme, id)
  }, [])

  const value = useMemo(() => ({ theme, ready, setTheme }), [theme, ready, setTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export const useThemeControls = () => useContext(ThemeContext)

export const useColors = (): ThemeColors => useContext(ThemeContext).theme.colors

/** Turns a colors → stylesheet factory into a hook; each theme's sheet is built once. */
export function themedStyles<T>(factory: (colors: ThemeColors) => T): () => T {
  const cache = new Map<ThemeColors, T>()
  return function useThemedStyles() {
    const colors = useColors()
    let styles = cache.get(colors)
    if (!styles) {
      styles = factory(colors)
      cache.set(colors, styles)
    }
    return styles
  }
}
