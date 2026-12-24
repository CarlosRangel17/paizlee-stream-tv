import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { FilterPills } from '@/components/FilterPills'
import { PosterGrid } from '@/components/PosterGrid'
import { ScreenHeader } from '@/components/ScreenHeader'
import { SearchField } from '@/components/SearchField'
import { TVButton } from '@/components/TVButton'
import { isAbortError } from '@/config/plex'
import { useMediaSource } from '@/context/SessionContext'
import { catalogPills, type CatalogPill } from '@/lib/library'
import { STORAGE_KEYS, readJson, writeJson } from '@/services/storage'
import { layout, spacing, themedStyles } from '@/theme'
import type { Metadatum } from '@/types/plex'

const DEBOUNCE_MS = 300
const RECENT_LIMIT = 8
const POPULAR = ['Horror', 'Comedy', 'Science Fiction', 'Animation', 'Thriller']

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((item) => typeof item === 'string')

function paramOf(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? ''
  return value ?? ''
}

export default function SearchScreen() {
  const styles = useStyles()
  const source = useMediaSource()
  const params = useLocalSearchParams<{ q?: string | string[] }>()
  const incoming = paramOf(params.q)

  const [query, setQuery] = useState(incoming)
  const [appliedIncoming, setAppliedIncoming] = useState(incoming)
  const [debounced, setDebounced] = useState(incoming)
  const [recent, setRecent] = useState<string[]>([])
  const [genres, setGenres] = useState<string[]>([])
  const [resultState, setResultState] = useState<{
    query: string
    items: Metadatum[]
    error: string | null
  } | null>(null)

  if (incoming && incoming !== appliedIncoming) {
    setAppliedIncoming(incoming)
    setQuery(incoming)
  }

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query), DEBOUNCE_MS)
    return () => clearTimeout(handle)
  }, [query])

  useEffect(() => {
    void readJson(STORAGE_KEYS.recentSearches, isStringArray).then((saved) => {
      if (saved) setRecent(saved)
    })
    const controller = new AbortController()
    Promise.all([source.getGenres('movie', controller.signal), source.getGenres('show', controller.signal)])
      .then(([movies, shows]) => {
        if (controller.signal.aborted) return
        const merged = [...movies]
        for (const genre of shows) if (!merged.includes(genre)) merged.push(genre)
        setGenres(merged)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [source])

  useEffect(() => {
    const q = debounced.trim()
    if (!q) return
    const controller = new AbortController()
    source
      .search(q, controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return
        setResultState({ query: q, items, error: null })
        setRecent((prev) => {
          const next = [q, ...prev.filter((item) => item.toLowerCase() !== q.toLowerCase())].slice(0, RECENT_LIMIT)
          void writeJson(STORAGE_KEYS.recentSearches, next)
          return next
        })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return
        setResultState({
          query: q,
          items: [],
          error: err instanceof Error ? err.message : 'Search failed.',
        })
      })
    return () => controller.abort()
  }, [debounced, source])

  const chips = useMemo<CatalogPill[]>(() => {
    const pills: CatalogPill[] = []
    for (const item of recent) pills.push({ id: `recent:${item}`, label: item })
    const popular = catalogPills(genres.length ? genres : POPULAR)
      .filter((pill) => pill.id !== 'all')
      .map((pill) => ({ id: `genre:${pill.label}`, label: pill.label }))
    for (const pill of popular) {
      if (!pills.some((existing) => existing.label.toLowerCase() === pill.label.toLowerCase())) pills.push(pill)
    }
    return pills
  }, [genres, recent])

  const openItem = useCallback((item: Metadatum) => {
    router.push({ pathname: '/detail/[ratingKey]', params: { ratingKey: item.ratingKey } })
  }, [])

  const applyChip = (id: string) => {
    const label = id.startsWith('recent:') ? id.slice('recent:'.length) : id.startsWith('genre:') ? id.slice('genre:'.length) : id
    setQuery(label)
  }

  const activeQuery = debounced.trim()
  const searching = activeQuery.length > 0
  const current = resultState?.query === activeQuery ? resultState : null
  const visibleResults = searching ? (current?.items ?? []) : []

  return (
    <View style={styles.screen}>
      <ScreenHeader eyebrow={source.label} title="Search" />
      <View style={styles.bar}>
        <SearchField value={query} onChangeText={setQuery} hasTVPreferredFocus />
        <TVButton label="Clear" icon="close" onPress={() => setQuery('')} disabled={!query} />
      </View>
      {chips.length ? <FilterPills pills={chips} value="" onChange={applyChip} /> : null}
      <PosterGrid
        items={visibleResults}
        onSelect={openItem}
        loading={searching && !current}
        error={current?.error ?? null}
        emptyMessage={
          searching
            ? `No movies or shows match “${activeQuery}”.`
            : 'Type a title, actor, or director, or pick a genre chip.'
        }
      />
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    bar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: layout.screenPadding,
      marginBottom: spacing.sm,
    },
  }),
)
