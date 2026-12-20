import { useCallback, useMemo } from 'react'
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TVFocusGuideView,
  View,
  useWindowDimensions,
  type ListRenderItem,
} from 'react-native'
import { PosterCard } from '@/components/PosterCard'
import { colors, focus, fontSize, layout, radii, spacing } from '@/theme'
import type { Metadatum } from '@/types/plex'

interface PosterGridProps {
  items: Metadatum[]
  onSelect: (item: Metadatum) => void
  loading?: boolean
  error?: string | null
  emptyMessage: string
  preferFirst?: boolean
}

const FOCUS_BLEED = Math.ceil(layout.posterHeight * (focus.scale - 1)) + focus.ringWidth * 2
const TITLE_BLOCK = 36

function chunkRows(items: Metadatum[], columns: number): Metadatum[][] {
  const rows: Metadatum[][] = []
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns))
  return rows
}

export function PosterGrid({ items, onSelect, loading, error, emptyMessage, preferFirst }: PosterGridProps) {
  const { width } = useWindowDimensions()
  const columns = layout.catalogColumns
  const inner = Math.max(0, width - layout.railCollapsed - layout.screenPadding * 2)
  const cardWidth = Math.floor((inner - layout.posterGap * (columns - 1)) / columns)
  const rows = useMemo(() => chunkRows(items, columns), [items, columns])
  const rowHeight = Math.round(cardWidth * (layout.posterHeight / layout.posterWidth)) + TITLE_BLOCK + FOCUS_BLEED

  const renderItem = useCallback<ListRenderItem<Metadatum[]>>(
    ({ item: row, index: rowIndex }) => (
      <View style={styles.row}>
        {row.map((item, colIndex) => (
          <PosterCard
            key={item.ratingKey}
            item={item}
            onPress={onSelect}
            width={cardWidth}
            hasTVPreferredFocus={preferFirst && rowIndex === 0 && colIndex === 0}
          />
        ))}
      </View>
    ),
    [cardWidth, onSelect, preferFirst],
  )

  const getItemLayout = useCallback(
    (_: ArrayLike<Metadatum[]> | null | undefined, index: number) => ({
      length: rowHeight,
      offset: rowHeight * index,
      index,
    }),
    [rowHeight],
  )

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.goldBright} />
      </View>
    )
  }

  if (error) {
    return (
      <View style={styles.message}>
        <Text style={styles.messageText}>{error}</Text>
      </View>
    )
  }

  if (items.length === 0) {
    return (
      <View style={styles.message}>
        <Text style={styles.messageText}>{emptyMessage}</Text>
      </View>
    )
  }

  return (
    <TVFocusGuideView autoFocus style={styles.guide}>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.map((item) => item.ratingKey).join(':')}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={5}
        removeClippedSubviews={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
      />
    </TVFocusGuideView>
  )
}

const styles = StyleSheet.create({
  guide: {
    flex: 1,
  },
  list: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: FOCUS_BLEED / 2,
    paddingBottom: spacing.xxxl,
  },
  row: {
    flexDirection: 'row',
    gap: layout.posterGap,
    marginBottom: spacing.md,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    marginHorizontal: layout.screenPadding,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  messageText: {
    color: colors.textMuted,
    fontSize: fontSize.md,
  },
})
