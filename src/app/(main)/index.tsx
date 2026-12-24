import { useCallback } from 'react'
import { ScrollView, StyleSheet } from 'react-native'
import { router } from 'expo-router'
import { MediaRow } from '@/components/MediaRow'
import { ScreenHeader } from '@/components/ScreenHeader'
import { useLibrary, type RowState } from '@/context/LibraryContext'
import { useMediaSource } from '@/context/SessionContext'
import { spacing, themedStyles } from '@/theme'
import type { Metadatum } from '@/types/plex'

const hasItems = (row: RowState) => row.status === 'ready' && row.items.length > 0

export default function HomeScreen() {
  const styles = useStyles()
  const source = useMediaSource()
  const { continueWatching, recentMovies, recentShows } = useLibrary()

  const openItem = useCallback((item: Metadatum) => {
    router.push({ pathname: '/detail/[ratingKey]', params: { ratingKey: item.ratingKey } })
  }, [])

  const playContinueWatching = useCallback((item: Metadatum) => {
    if (item.type === 'movie' || item.type === 'episode') {
      router.push({ pathname: '/player/[ratingKey]', params: { ratingKey: item.ratingKey } })
      return
    }
    openItem(item)
  }, [openItem])

  // Initial focus lands on the first card of the top-most row that has content.
  const preferred = [continueWatching, recentMovies, recentShows].find(hasItems)

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <ScreenHeader eyebrow={source.label} title="Home" />
      <MediaRow
        title="Continue Watching"
        row={continueWatching}
        onSelect={playContinueWatching}
        showProgress
        preferFirst={preferred === continueWatching}
        emptyMessage="Nothing in progress yet. Start something and it will show up here."
      />
      <MediaRow
        title="Recently Added Movies"
        row={recentMovies}
        onSelect={openItem}
        preferFirst={preferred === recentMovies}
        emptyMessage="No movie libraries were found on this server."
      />
      <MediaRow
        title="Recently Added TV Shows"
        row={recentShows}
        onSelect={openItem}
        preferFirst={preferred === recentShows}
        emptyMessage="No TV libraries were found on this server."
      />
    </ScrollView>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    content: {
      paddingBottom: spacing.xxxl,
    },
  }),
)
