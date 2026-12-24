import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react'
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ListRenderItem,
} from 'react-native'
import { COMPACT_CAPTION_HEIGHT, PosterCard } from '@/components/PosterCard'
import { TVFocusGuide } from '@/components/TVFocusGuide'
import type { ResolvedShelf } from '@/services/shelves'
import { focus, fontSize, layout, radii, spacing, themedStyles, useColors } from '@/theme'
import type { Metadatum } from '@/types/plex'

export interface PosterGridHandle {
  /** Scrolls so the row holding `items[index]` is at the top. */
  scrollToIndex: (index: number) => void
}

interface PosterGridProps {
  items: Metadatum[]
  onSelect: (item: Metadatum) => void
  loading?: boolean
  error?: string | null
  emptyMessage: string
  preferFirst?: boolean
  /** Size posters so `layout.catalogRows` rows are fully visible without scrolling. */
  fitRows?: boolean
  /** Curated rows scrolled above the grid. */
  shelves?: ResolvedShelf[]
  /** Heading between the shelves and the grid. */
  gridTitle?: string
  /** Grid focus only; shelf cards do not report. */
  onItemFocus?: (item: Metadatum) => void
  /** The `items` index focus should land on when it next enters the grid. */
  jumpIndex?: number | null
  ref?: Ref<PosterGridHandle>
}

const PAD_LEFT = spacing.xl
const PAD_RIGHT = spacing.sm
const PAD_TOP = 6
const ROW_GAP = 6
const MIN_GAP = spacing.sm
const MAX_GAP = spacing.xl
const RING = focus.ringWidth * 2
const HEADING_HEIGHT = 30

type Entry =
  | { type: 'shelf'; key: string; shelf: ResolvedShelf; height: number }
  | { type: 'heading'; key: string; title: string; height: number }
  | { type: 'posters'; key: string; start: number; row: Metadatum[]; height: number }

interface Metrics {
  cardWidth: number
  gap: number
  rowHeight: number
}

function measure(width: number, height: number, fitRows: boolean): Metrics {
  const columns = layout.catalogColumns
  const inner = width - PAD_LEFT - PAD_RIGHT
  const maxSurface = Math.floor((inner - MIN_GAP * (columns - 1)) / columns) - RING
  let surface = maxSurface
  if (fitRows) {
    const rowBudget = Math.floor((height - PAD_TOP) / layout.catalogRows)
    surface = Math.min(maxSurface, Math.floor((rowBudget - RING - COMPACT_CAPTION_HEIGHT - ROW_GAP) / 1.5))
  }
  surface -= surface % 2 // an even width keeps the 2:3 height a whole number
  const cardWidth = surface + RING
  const gap = Math.min(MAX_GAP, Math.floor((inner - cardWidth * columns) / (columns - 1)))
  const caption = fitRows ? COMPACT_CAPTION_HEIGHT : COMPACT_CAPTION_HEIGHT + 18
  return { cardWidth, gap, rowHeight: surface * 1.5 + RING + caption + ROW_GAP }
}

export function PosterGrid({
  items,
  onSelect,
  loading,
  error,
  emptyMessage,
  preferFirst,
  fitRows = false,
  shelves,
  gridTitle,
  onItemFocus,
  jumpIndex,
  ref,
}: PosterGridProps) {
  const styles = useStyles()
  const colors = useColors()
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const [jumpTarget, setJumpTarget] = useState<View | null>(null)
  const listRef = useRef<FlatList<Entry>>(null)
  const boxRef = useRef<View>(null)
  const metrics = size ? measure(size.width, size.height, fitRows) : null

  const cardWidth = metrics?.cardWidth ?? 0
  const gap = metrics?.gap ?? 0
  const rowHeight = metrics?.rowHeight ?? 0

  const { entries, offsets, gridStart } = useMemo(() => {
    const list: Entry[] = []
    for (const shelf of shelves ?? []) {
      // title + focus bleed + card + one-line caption
      const height = HEADING_HEIGHT + rowHeight - ROW_GAP + spacing.md
      list.push({ type: 'shelf', key: `shelf:${shelf.id}`, shelf, height })
    }
    if (list.length && gridTitle) list.push({ type: 'heading', key: 'heading', title: gridTitle, height: HEADING_HEIGHT })
    const start = list.length
    for (let i = 0; i < items.length; i += layout.catalogColumns) {
      const row = items.slice(i, i + layout.catalogColumns)
      list.push({ type: 'posters', key: row[0].ratingKey, start: i, row, height: rowHeight })
    }
    const tops: number[] = []
    let top = 0
    for (const entry of list) {
      tops.push(top)
      top += entry.height
    }
    return { entries: list, offsets: tops, gridStart: start }
  }, [items, shelves, gridTitle, rowHeight])

  useImperativeHandle(
    ref,
    () => ({
      scrollToIndex: (index: number) => {
        const offset = offsets[gridStart + Math.floor(index / layout.catalogColumns)]
        if (offset !== undefined) listRef.current?.scrollToOffset({ offset, animated: false })
      },
    }),
    [offsets, gridStart],
  )

  const renderItem = useCallback<ListRenderItem<Entry>>(
    ({ item: entry, index: entryIndex }) => {
      if (entry.type === 'heading') {
        return (
          <Text style={styles.heading} numberOfLines={1}>
            {entry.title}
          </Text>
        )
      }
      if (entry.type === 'shelf') {
        return (
          <View style={{ height: entry.height }}>
            <Text style={styles.heading} numberOfLines={1}>
              {entry.shelf.title}
            </Text>
            <TVFocusGuide autoFocus>
              <FlatList
                horizontal
                data={entry.shelf.items}
                keyExtractor={(item) => item.ratingKey}
                renderItem={({ item }) => <PosterCard item={item} onPress={onSelect} width={cardWidth} compact />}
                initialNumToRender={layout.catalogColumns + 1}
                showsHorizontalScrollIndicator={false}
                removeClippedSubviews={false}
                contentContainerStyle={[styles.shelfContent, { gap }]}
              />
            </TVFocusGuide>
          </View>
        )
      }
      return (
        <View style={[styles.row, { height: entry.height, gap }]}>
          {entry.row.map((item, column) => {
            const index = entry.start + column
            return (
              <PosterCard
                key={item.ratingKey}
                item={item}
                onPress={onSelect}
                onFocus={onItemFocus}
                width={cardWidth}
                compact={fitRows}
                focusRef={index === jumpIndex ? setJumpTarget : undefined}
                hasTVPreferredFocus={preferFirst && entryIndex === 0 && column === 0}
              />
            )
          })}
        </View>
      )
    },
    [styles, cardWidth, gap, fitRows, jumpIndex, onSelect, onItemFocus, preferFirst],
  )

  const getItemLayout = useCallback(
    (_: ArrayLike<Entry> | null | undefined, index: number) => ({
      length: entries[index]?.height ?? rowHeight,
      offset: offsets[index] ?? 0,
      index,
    }),
    [entries, offsets, rowHeight],
  )

  const applySize = useCallback((width: number, height: number) => {
    if (width <= 0 || height <= 0) return
    setSize((prev) => (prev?.width === width && prev.height === height ? prev : { width, height }))
  }, [])

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout
      applySize(width, height)
    },
    [applySize],
  )

  // Some hosts deliver the first layout late; measure once so the 6-column grid can size itself.
  useEffect(() => {
    if (size) return
    const frame = requestAnimationFrame(() => {
      boxRef.current?.measure((_x, _y, width, height) => applySize(width, height))
    })
    return () => cancelAnimationFrame(frame)
  }, [applySize, loading, size])

  const renderBody = () => {
    if (loading) {
      return (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      )
    }
    if (error || (items.length === 0 && !shelves?.length)) {
      return (
        <View style={styles.message}>
          <Text style={styles.messageText}>{error || emptyMessage}</Text>
        </View>
      )
    }
    if (!metrics) return null
    return (
      <TVFocusGuide autoFocus destinations={jumpTarget ? [jumpTarget] : []} style={styles.guide}>
        <FlatList
          ref={listRef}
          data={entries}
          keyExtractor={(entry) => entry.key}
          renderItem={renderItem}
          getItemLayout={getItemLayout}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={5}
          removeClippedSubviews={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
        />
      </TVFocusGuide>
    )
  }

  // One measured container for every state: onLayout added to an already-mounted view may never fire.
  return (
    <View ref={boxRef} style={styles.guide} onLayout={onLayout}>
      {renderBody()}
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    guide: {
      flex: 1,
    },
    list: {
      paddingTop: PAD_TOP,
      paddingBottom: spacing.xxl,
    },
    row: {
      flexDirection: 'row',
      paddingLeft: PAD_LEFT,
    },
    shelfContent: {
      paddingLeft: PAD_LEFT,
      paddingRight: PAD_RIGHT,
      paddingVertical: spacing.xs,
    },
    heading: {
      height: HEADING_HEIGHT,
      lineHeight: HEADING_HEIGHT,
      marginLeft: PAD_LEFT,
      color: colors.text,
      fontSize: fontSize.lg,
      fontWeight: '700',
    },
    centered: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    message: {
      marginHorizontal: PAD_LEFT,
      marginTop: spacing.lg,
      padding: spacing.lg,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    messageText: {
      color: colors.textMuted,
      fontSize: fontSize.md,
    },
  }),
)
