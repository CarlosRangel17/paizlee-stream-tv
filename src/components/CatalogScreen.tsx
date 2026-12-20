import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { FilterPills } from '@/components/FilterPills'
import { PosterGrid } from '@/components/PosterGrid'
import { ScreenHeader } from '@/components/ScreenHeader'
import { filterCatalog } from '@/config/curated'
import { isAbortError } from '@/config/plex'
import { useMediaSource } from '@/context/SessionContext'
import { catalogPills } from '@/lib/library'
import { colors } from '@/theme'
import type { LibraryKind } from '@/types/app'
import type { Metadatum } from '@/types/plex'

interface CatalogScreenProps {
  kind: LibraryKind
  title: string
  emptyLibrary: string
}

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; items: Metadatum[]; genres: string[] }
  | { status: 'error'; message: string }

export function CatalogScreen({ kind, title, emptyLibrary }: CatalogScreenProps) {
  const source = useMediaSource()
  const [filterId, setFilterId] = useState('all')
  const [loaded, setLoaded] = useState<({ kind: LibraryKind } & LoadState) | null>(null)
  const state: LoadState = useMemo(
    () => (loaded?.kind === kind ? loaded : { status: 'loading' }),
    [kind, loaded],
  )

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([source.getCatalog(kind, 'all', controller.signal), source.getGenres(kind, controller.signal)])
      .then(([items, genres]) => {
        if (!controller.signal.aborted) setLoaded({ kind, status: 'ready', items, genres })
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return
        const message = err instanceof Error ? err.message : 'Could not load this library.'
        setLoaded({ kind, status: 'error', message })
      })
    return () => controller.abort()
  }, [kind, source])

  const pills = useMemo(() => catalogPills(state.status === 'ready' ? state.genres : []), [state])

  const visible = useMemo(() => {
    if (state.status !== 'ready') return []
    return filterCatalog(state.items, filterId)
  }, [filterId, state])

  const openItem = useCallback((item: Metadatum) => {
    router.push({ pathname: '/detail/[ratingKey]', params: { ratingKey: item.ratingKey } })
  }, [])

  const emptyMessage =
    state.status === 'ready' && state.items.length === 0
      ? emptyLibrary
      : `No titles match this ${filterId === 'all' ? 'library' : 'filter'}.`

  return (
    <View style={styles.screen}>
      <ScreenHeader eyebrow={source.label} title={title} />
      <FilterPills pills={pills} value={filterId} onChange={setFilterId} preferFirst />
      <PosterGrid
        items={visible}
        onSelect={openItem}
        loading={state.status === 'loading'}
        error={state.status === 'error' ? state.message : null}
        emptyMessage={emptyMessage}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
})
