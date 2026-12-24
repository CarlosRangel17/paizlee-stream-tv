import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import { AlphabetRail } from '@/components/AlphabetRail'
import { CustomizeShelvesModal } from '@/components/CustomizeShelvesModal'
import { FilterPills } from '@/components/FilterPills'
import { LibraryHeader } from '@/components/LibraryHeader'
import { PosterGrid, type PosterGridHandle } from '@/components/PosterGrid'
import { TVButton } from '@/components/TVButton'
import { filterCatalog } from '@/config/curated'
import { isAbortError } from '@/config/plex'
import { useMediaSource } from '@/context/SessionContext'
import { useShelves } from '@/hooks/useShelves'
import { catalogPills, letterIndex, letterOf } from '@/lib/library'
import { categoryLabelOf } from '@/services/shelves'
import { themedStyles } from '@/theme'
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

const NO_ITEMS: Metadatum[] = []

export function CatalogScreen({ kind, title, emptyLibrary }: CatalogScreenProps) {
  const styles = useStyles()
  const source = useMediaSource()
  const [filterId, setFilterId] = useState('all')
  const [loaded, setLoaded] = useState<({ kind: LibraryKind } & LoadState) | null>(null)
  const [activeLetter, setActiveLetter] = useState<string | null>(null)
  const [jumpIndex, setJumpIndex] = useState<number | null>(null)
  const [customizing, setCustomizing] = useState(false)
  const gridRef = useRef<PosterGridHandle>(null)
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
    if (state.status !== 'ready') return NO_ITEMS
    return filterCatalog(state.items, filterId)
  }, [filterId, state])

  const letters = useMemo(() => letterIndex(visible), [visible])
  const categoryId = state.status === 'ready' && filterId !== 'all' ? filterId : null
  const shelves = useShelves(kind, categoryId, visible)

  const changeFilter = useCallback((id: string) => {
    setFilterId(id)
    setActiveLetter(null)
    setJumpIndex(null)
  }, [])

  const openItem = useCallback((item: Metadatum) => {
    router.push({ pathname: '/detail/[ratingKey]', params: { ratingKey: item.ratingKey } })
  }, [])

  const followFocus = useCallback((item: Metadatum) => {
    setActiveLetter(letterOf(item))
    setJumpIndex(null)
  }, [])

  const jumpTo = (letter: string) => {
    const index = letters.get(letter)
    if (index === undefined) return
    setActiveLetter(letter)
    setJumpIndex(index)
    gridRef.current?.scrollToIndex(index)
  }

  const emptyMessage =
    state.status === 'ready' && state.items.length === 0
      ? emptyLibrary
      : `No titles match this ${filterId === 'all' ? 'library' : 'filter'}.`
  const currentLetter = activeLetter ?? (visible.length ? letterOf(visible[0]) : null)
  const categoryLabel = categoryId ? categoryLabelOf(categoryId) : ''

  return (
    <View style={styles.screen}>
      <View style={styles.main}>
        <LibraryHeader
          title={title}
          eyebrow={source.label}
          count={state.status === 'ready' ? visible.length : null}
          sortLabel="By Title"
          action={
            categoryId ? (
              <TVButton label="Customize Shelves" icon="options" size="sm" onPress={() => setCustomizing(true)} />
            ) : null
          }
        />
        <FilterPills pills={pills} value={filterId} onChange={changeFilter} preferFirst compact />
        <PosterGrid
          key={filterId}
          ref={gridRef}
          items={visible}
          onSelect={openItem}
          onItemFocus={followFocus}
          jumpIndex={jumpIndex}
          fitRows
          shelves={shelves.resolved}
          gridTitle={`All ${categoryLabel}`}
          loading={state.status === 'loading' || shelves.loading}
          error={state.status === 'error' ? state.message : null}
          emptyMessage={emptyMessage}
        />
      </View>
      <AlphabetRail
        available={letters}
        active={currentLetter}
        // Merely passing over the current letter keeps your place; selecting it returns to its first title.
        onFocusLetter={(letter) => {
          if (letter !== currentLetter) jumpTo(letter)
        }}
        onSelectLetter={jumpTo}
      />
      {categoryId ? (
        <CustomizeShelvesModal
          visible={customizing}
          categoryId={categoryId}
          categoryLabel={categoryLabel}
          shelves={shelves.shelves}
          onChange={shelves.update}
          onClose={() => setCustomizing(false)}
        />
      ) : null}
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      flexDirection: 'row',
      backgroundColor: colors.canvas,
    },
    main: {
      flex: 1,
    },
  }),
)
