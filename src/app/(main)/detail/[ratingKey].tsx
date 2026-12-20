import { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { ProgressBar } from '@/components/ProgressBar'
import { TVButton } from '@/components/TVButton'
import { isAbortError } from '@/config/plex'
import { useMediaSource } from '@/context/SessionContext'
import { displayTitleOf, formatDuration, tagsOf } from '@/lib/library'
import { colors, fontSize, layout, radii, spacing } from '@/theme'
import { progressOf } from '@/types/app'
import type { Metadatum } from '@/types/plex'

type DetailState = { ratingKey: string } & (
  | { status: 'ready'; item: Metadatum }
  | { status: 'error'; message: string }
)

export default function DetailScreen() {
  const { ratingKey } = useLocalSearchParams<{ ratingKey: string }>()
  const source = useMediaSource()
  const [loaded, setLoaded] = useState<DetailState | null>(null)
  const state = loaded?.ratingKey === ratingKey ? loaded : null

  useEffect(() => {
    const controller = new AbortController()
    source
      .getMetadata(ratingKey, controller.signal)
      .then((item) => {
        if (controller.signal.aborted) return
        setLoaded(
          item
            ? { ratingKey, status: 'ready', item }
            : { ratingKey, status: 'error', message: 'This title is no longer available.' },
        )
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return
        const message = err instanceof Error ? err.message : 'Could not load this title.'
        setLoaded({ ratingKey, status: 'error', message })
      })
    return () => controller.abort()
  }, [ratingKey, source])

  if (state?.status !== 'ready') {
    return (
      <View style={[styles.screen, styles.centered]}>
        {!state ? (
          <ActivityIndicator size="large" color={colors.goldBright} />
        ) : (
          <>
            <Text style={styles.error}>{state.message}</Text>
            <TVButton label="Back" icon="arrow-back" onPress={() => router.back()} hasTVPreferredFocus />
          </>
        )}
      </View>
    )
  }

  const { item } = state
  const isEpisode = item.type === 'episode'
  const poster = isEpisode ? (item.grandparentThumb ?? item.thumb) : item.thumb
  const backdrop = isEpisode ? (item.grandparentArt ?? item.art) : item.art
  const progress = progressOf(item)
  const cast = tagsOf(item.Role).slice(0, 6)
  const directors = tagsOf(item.Director)
  const meta = [
    isEpisode ? `S${item.parentIndex ?? '?'} · E${item.index ?? '?'}` : null,
    item.year?.toString(),
    item.contentRating,
    formatDuration(item.duration),
    item.type === 'show' && item.childCount ? `${item.childCount} seasons` : null,
  ].filter(Boolean)

  return (
    <View style={styles.screen}>
      <Image
        source={source.imageSource(backdrop ?? poster, 960, 540)}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        blurRadius={24}
        cachePolicy="memory-disk"
      />
      <View style={styles.scrim} />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.posterFrame}>
          <Image
            source={source.imageSource(poster, layout.posterWidth * 3, layout.posterHeight * 3)}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        </View>

        <View style={styles.info}>
          {isEpisode ? <Text style={styles.eyebrow}>{displayTitleOf(item).toUpperCase()}</Text> : null}
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.meta}>{meta.join('   ·   ')}</Text>
          {item.Genre?.length ? <Text style={styles.genres}>{tagsOf(item.Genre).join(' / ')}</Text> : null}
          {item.tagline ? <Text style={styles.tagline}>{item.tagline}</Text> : null}
          <Text style={styles.summary} numberOfLines={5}>
            {item.summary}
          </Text>

          {progress !== undefined ? (
            <View style={styles.progressRow}>
              <ProgressBar progress={progress} style={styles.progressBar} />
              <Text style={styles.progressText}>{Math.round(progress * 100)}% watched</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <TVButton
              label={progress !== undefined ? 'Resume' : 'Play'}
              icon="play"
              variant="primary"
              hasTVPreferredFocus={item.type !== 'show'}
              disabled={item.type === 'show'}
            />
            <TVButton
              label="Back"
              icon="arrow-back"
              onPress={() => router.back()}
              hasTVPreferredFocus={item.type === 'show'}
            />
          </View>
          <Text style={styles.note}>Playback arrives with the player in the next milestone.</Text>

          {directors.length ? <Credit label="Director" value={directors.join(', ')} /> : null}
          {cast.length ? <Credit label="Cast" value={cast.join(', ')} /> : null}
          {item.studio ? <Credit label="Studio" value={item.studio} /> : null}
        </View>
      </ScrollView>
    </View>
  )
}

function Credit({ label, value }: { label: string; value: string }) {
  return (
    <Text style={styles.credit}>
      <Text style={styles.creditLabel}>{label}  </Text>
      {value}
    </Text>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.overlay,
  },
  content: {
    flexDirection: 'row',
    gap: spacing.xxl,
    padding: layout.screenPadding,
    paddingTop: spacing.xxxl,
  },
  posterFrame: {
    width: 200,
    aspectRatio: 2 / 3,
    borderRadius: radii.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  info: {
    flex: 1,
    maxWidth: 560,
  },
  eyebrow: {
    color: colors.goldBright,
    fontSize: fontSize.xs,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: spacing.xs,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.xxl,
    fontWeight: '800',
  },
  meta: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: fontSize.sm,
    fontWeight: '600',
  },
  genres: {
    marginTop: spacing.xs,
    color: colors.textDim,
    fontSize: fontSize.sm,
  },
  tagline: {
    marginTop: spacing.md,
    color: colors.goldBright,
    fontSize: fontSize.md,
    fontStyle: 'italic',
  },
  summary: {
    marginTop: spacing.md,
    color: colors.text,
    fontSize: fontSize.md,
    lineHeight: 22,
  },
  progressRow: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  progressBar: {
    width: 200,
  },
  progressText: {
    color: colors.textMuted,
    fontSize: fontSize.xs,
  },
  actions: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    gap: spacing.lg,
  },
  note: {
    marginTop: spacing.sm,
    color: colors.textDim,
    fontSize: fontSize.xs,
  },
  credit: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: fontSize.sm,
  },
  creditLabel: {
    color: colors.textDim,
    fontWeight: '700',
  },
  error: {
    color: colors.textMuted,
    fontSize: fontSize.md,
  },
})
