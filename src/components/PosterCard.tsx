import { memo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { FocusableCard } from '@/components/FocusableCard'
import { ProgressBar } from '@/components/ProgressBar'
import { useMediaSource } from '@/context/SessionContext'
import { displayTitleOf, subtitleOf } from '@/lib/library'
import { colors, fontSize, layout, radii, spacing } from '@/theme'
import { progressOf } from '@/types/app'
import type { Metadatum } from '@/types/plex'

interface PosterCardProps {
  item: Metadatum
  onPress: (item: Metadatum) => void
  showProgress?: boolean
  hasTVPreferredFocus?: boolean
  /** Override the default row poster width (used by catalog grids). */
  width?: number
}

function PosterCardImpl({ item, onPress, showProgress, hasTVPreferredFocus, width }: PosterCardProps) {
  const source = useMediaSource()
  const [failed, setFailed] = useState(false)
  const title = displayTitleOf(item)
  const subtitle = subtitleOf(item)
  const poster = item.type === 'episode' ? (item.grandparentThumb ?? item.thumb) : item.thumb
  const image = failed ? undefined : source.imageSource(poster, layout.posterWidth * 2, layout.posterHeight * 2)
  const progress = showProgress ? progressOf(item) : undefined

  return (
    <View style={[styles.container, width !== undefined && { width }]}>
      <FocusableCard
        onPress={() => onPress(item)}
        hasTVPreferredFocus={hasTVPreferredFocus}
        accessibilityLabel={title}
        radius={radii.md}
      >
        <View style={styles.poster}>
          {image ? (
            <Image
              source={image}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={150}
              recyclingKey={item.ratingKey}
              cachePolicy="memory-disk"
              onError={() => setFailed(true)}
            />
          ) : (
            <View style={styles.placeholder}>
              <Text style={styles.placeholderText} numberOfLines={4}>
                {title}
              </Text>
            </View>
          )}
          {progress !== undefined && <ProgressBar progress={progress} style={styles.progress} />}
        </View>
      </FocusableCard>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  )
}

export const PosterCard = memo(PosterCardImpl)

const styles = StyleSheet.create({
  container: {
    width: layout.posterWidth,
  },
  poster: {
    width: '100%',
    aspectRatio: layout.posterWidth / layout.posterHeight,
    backgroundColor: colors.card,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  placeholderText: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    fontWeight: '700',
    textAlign: 'center',
  },
  progress: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    bottom: spacing.sm,
  },
  title: {
    marginTop: spacing.sm,
    color: colors.text,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  subtitle: {
    marginTop: 2,
    color: colors.textMuted,
    fontSize: fontSize.xs,
  },
})
