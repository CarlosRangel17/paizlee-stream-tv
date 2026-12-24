import { useCallback } from 'react'
import { ActivityIndicator, FlatList, StyleSheet, Text, View, type ListRenderItem } from 'react-native'
import { PosterCard } from '@/components/PosterCard'
import type { RowState } from '@/context/LibraryContext'
import { focus, fontSize, layout, radii, spacing, themedStyles, useColors } from '@/theme'
import type { Metadatum } from '@/types/plex'

interface MediaRowProps {
  title: string
  row: RowState
  onSelect: (item: Metadatum) => void
  emptyMessage: string
  showProgress?: boolean
  /** Gives the first card initial focus (used by the top row on Home). */
  preferFirst?: boolean
}

const ITEM_STRIDE = layout.posterWidth + layout.posterGap
// Room for the 1.05x scale and the 4px ring so focused cards are never clipped.
const FOCUS_BLEED = Math.ceil(layout.posterHeight * (focus.scale - 1)) + focus.ringWidth * 2

const keyOf = (item: Metadatum) => item.ratingKey

export function MediaRow({ title, row, onSelect, emptyMessage, showProgress, preferFirst }: MediaRowProps) {
  const styles = useStyles()
  const renderItem = useCallback<ListRenderItem<Metadatum>>(
    ({ item, index }) => (
      <PosterCard
        item={item}
        onPress={onSelect}
        showProgress={showProgress}
        hasTVPreferredFocus={preferFirst && index === 0}
      />
    ),
    [onSelect, showProgress, preferFirst],
  )

  const getItemLayout = useCallback(
    (_: ArrayLike<Metadatum> | null | undefined, index: number) => ({
      length: ITEM_STRIDE,
      offset: ITEM_STRIDE * index,
      index,
    }),
    [],
  )

  return (
    <View style={styles.section}>
      <Text style={styles.title}>{title}</Text>
      {row.status === 'loading' || row.status === 'idle' ? (
        <RowSkeleton />
      ) : row.status === 'error' ? (
        <RowMessage message={row.error ?? 'Could not load this row.'} tone="error" />
      ) : row.items.length === 0 ? (
        <RowMessage message={emptyMessage} />
      ) : (
        <FlatList
          horizontal
          data={row.items}
          keyExtractor={keyOf}
          renderItem={renderItem}
          getItemLayout={getItemLayout}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          removeClippedSubviews={false}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={Separator}
          style={styles.list}
        />
      )}
    </View>
  )
}

function Separator() {
  return <View style={{ width: layout.posterGap }} />
}

function RowSkeleton() {
  const styles = useStyles()
  const colors = useColors()
  return (
    <View style={[styles.listContent, styles.skeletonRow]}>
      {Array.from({ length: 6 }, (_, i) => (
        <View key={i} style={styles.skeletonCard}>
          {i === 0 ? <ActivityIndicator color={colors.accent} /> : null}
        </View>
      ))}
    </View>
  )
}

function RowMessage({ message, tone }: { message: string; tone?: 'error' }) {
  const styles = useStyles()
  return (
    <View style={[styles.message, tone === 'error' && styles.messageError]}>
      <Text style={styles.messageText}>{message}</Text>
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    section: {
      marginBottom: spacing.lg,
    },
    title: {
      color: colors.text,
      fontSize: fontSize.lg,
      fontWeight: '700',
      marginLeft: layout.screenPadding,
      marginBottom: spacing.xs,
    },
    list: {
      flexGrow: 0,
    },
    listContent: {
      paddingHorizontal: layout.screenPadding,
      paddingVertical: FOCUS_BLEED / 2 + spacing.xs,
    },
    skeletonRow: {
      flexDirection: 'row',
      gap: layout.posterGap,
      alignItems: 'center',
    },
    skeletonCard: {
      width: layout.posterWidth,
      height: layout.posterHeight,
      borderRadius: radii.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    message: {
      marginHorizontal: layout.screenPadding,
      marginVertical: spacing.md,
      padding: spacing.lg,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    messageError: {
      borderColor: colors.danger,
    },
    messageText: {
      color: colors.textMuted,
      fontSize: fontSize.md,
    },
  }),
)
