import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { router, useLocalSearchParams } from 'expo-router'
import { FilterPills } from '@/components/FilterPills'
import { FocusableCard } from '@/components/FocusableCard'
import { ProgressBar } from '@/components/ProgressBar'
import { TVButton } from '@/components/TVButton'
import { TVFocusGuide } from '@/components/TVFocusGuide'
import { isAbortError } from '@/config/plex'
import { useMediaSource } from '@/context/SessionContext'
import {
  displayTitleOf,
  formatAudio,
  formatDuration,
  formatResolution,
  tagsOf,
} from '@/lib/library'
import { fontSize, layout, radii, spacing, themedStyles, useColors, withAlpha } from '@/theme'
import { progressOf } from '@/types/app'
import type { Metadatum } from '@/types/plex'

type DetailState = { ratingKey: string } & (
  | { status: 'ready'; item: Metadatum }
  | { status: 'error'; message: string }
)

function paramOf(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? ''
  return value ?? ''
}

export default function DetailScreen() {
  const styles = useStyles()
  const colors = useColors()
  const params = useLocalSearchParams<{ ratingKey: string | string[] }>()
  const ratingKey = paramOf(params.ratingKey)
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
          <ActivityIndicator size="large" color={colors.accent} />
        ) : (
          <>
            <Text style={styles.error}>{state.message}</Text>
            <TVButton label="Back" icon="arrow-back" onPress={() => router.back()} hasTVPreferredFocus />
          </>
        )}
      </View>
    )
  }

  return <DetailBody item={state.item} />
}

function DetailBody({ item }: { item: Metadatum }) {
  const styles = useStyles()
  const colors = useColors()
  const source = useMediaSource()
  const isEpisode = item.type === 'episode'
  const isShow = item.type === 'show'
  const poster = isEpisode ? (item.grandparentThumb ?? item.thumb) : item.thumb
  const backdrop = isEpisode ? (item.grandparentArt ?? item.art) : item.art
  const progress = progressOf(item)
  const media = item.Media?.[0]
  const cast = tagsOf(item.Role)
  const directors = tagsOf(item.Director)
  const genres = tagsOf(item.Genre)

  const [seasons, setSeasons] = useState<Metadatum[]>([])
  const [seasonKey, setSeasonKey] = useState<string | null>(null)
  const [episodes, setEpisodes] = useState<Metadatum[]>([])
  const [episodeError, setEpisodeError] = useState<string | null>(null)

  useEffect(() => {
    if (!isShow) return
    const controller = new AbortController()
    source
      .getChildren(item.ratingKey, controller.signal)
      .then((children) => {
        if (controller.signal.aborted) return
        const seasonItems = children.filter((child) => child.type === 'season')
        const nextSeasons = seasonItems.length ? seasonItems : children
        setSeasons(nextSeasons)
        setSeasonKey(nextSeasons[0]?.ratingKey ?? null)
        if (!seasonItems.length && children.every((child) => child.type === 'episode')) {
          setEpisodes(children)
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return
        setEpisodeError(err instanceof Error ? err.message : 'Could not load seasons.')
      })
    return () => controller.abort()
  }, [isShow, item.ratingKey, source])

  useEffect(() => {
    if (!isShow || !seasonKey) return
    const selected = seasons.find((season) => season.ratingKey === seasonKey)
    if (selected?.type === 'episode') return
    const controller = new AbortController()
    source
      .getChildren(seasonKey, controller.signal)
      .then((children) => {
        if (!controller.signal.aborted) setEpisodes(children.filter((child) => child.type === 'episode' || child.type === 'season'))
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return
        setEpisodeError(err instanceof Error ? err.message : 'Could not load episodes.')
      })
    return () => controller.abort()
  }, [isShow, seasonKey, seasons, source])

  const seasonPills = useMemo(
    () =>
      seasons
        .filter((season) => season.type === 'season')
        .map((season) => ({
          id: season.ratingKey,
          label: season.title || `Season ${season.index ?? ''}`.trim(),
        })),
    [seasons],
  )

  const meta = [
    isEpisode ? `S${item.parentIndex ?? '?'} · E${item.index ?? '?'}` : null,
    item.year?.toString(),
    item.contentRating,
    isShow
      ? item.childCount
        ? `${item.childCount} season${item.childCount === 1 ? '' : 's'}`
        : null
      : formatDuration(item.duration ?? media?.duration),
    item.studio,
  ].filter(Boolean)

  const badges = [formatResolution(media?.videoResolution), formatAudio(media), media?.videoCodec?.toUpperCase()].filter(
    Boolean,
  ) as string[]

  const openPerson = (name: string) => {
    router.push({ pathname: '/search', params: { q: name } })
  }

  const playTitle = () => {
    router.push({ pathname: '/player/[ratingKey]', params: { ratingKey: item.ratingKey } })
  }

  const openEpisode = (episode: Metadatum) => {
    router.push({ pathname: '/player/[ratingKey]', params: { ratingKey: episode.ratingKey } })
  }

  return (
    <View style={styles.screen}>
      <Image
        source={source.imageSource(backdrop ?? poster, 1280, 720)}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="memory-disk"
      />
      <LinearGradient
        colors={[withAlpha(colors.canvas, 0.35), withAlpha(colors.canvas, 0.82), colors.canvas]}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[colors.canvas, withAlpha(colors.canvas, 0.72), withAlpha(colors.canvas, 0)]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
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
            {genres.length ? <Text style={styles.genres}>{genres.join(' / ')}</Text> : null}

            {badges.length ? (
              <View style={styles.badges}>
                {badges.map((badge) => (
                  <View key={badge} style={styles.badge}>
                    <Text style={styles.badgeText}>{badge}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {item.tagline ? <Text style={styles.tagline}>{item.tagline}</Text> : null}
            <Text style={styles.summary}>{item.summary}</Text>

            {progress !== undefined ? (
              <View style={styles.progressRow}>
                <ProgressBar progress={progress} style={styles.progressBar} />
                <Text style={styles.progressText}>{Math.round(progress * 100)}% watched</Text>
              </View>
            ) : null}

            <TVFocusGuide autoFocus style={styles.actions}>
              <TVButton
                label={progress !== undefined ? 'Resume' : 'Play'}
                icon="play"
                variant="primary"
                size="lg"
                hasTVPreferredFocus
                onPress={playTitle}
              />
              <TVButton label="Back" icon="arrow-back" onPress={() => router.back()} />
            </TVFocusGuide>
          </View>
        </View>

        {directors.length ? (
          <CreditRow label="Director" names={directors} onSelect={openPerson} />
        ) : null}
        {cast.length ? <CreditRow label="Cast" names={cast} onSelect={openPerson} /> : null}

        {isShow ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Episodes</Text>
            {episodeError ? <Text style={styles.error}>{episodeError}</Text> : null}
            {seasonPills.length ? (
              <FilterPills pills={seasonPills} value={seasonKey ?? ''} onChange={setSeasonKey} />
            ) : null}
            {episodes
              .filter((episode) => episode.type === 'episode')
              .map((episode) => (
                <EpisodeRow key={episode.ratingKey} episode={episode} onPress={() => openEpisode(episode)} />
              ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  )
}

function CreditRow({ label, names, onSelect }: { label: string; names: string[]; onSelect: (name: string) => void }) {
  const styles = useStyles()
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{label}</Text>
      <FilterPills
        pills={names.map((name) => ({ id: name, label: name }))}
        value=""
        onChange={onSelect}
      />
    </View>
  )
}

function EpisodeRow({ episode, onPress }: { episode: Metadatum; onPress: () => void }) {
  const styles = useStyles()
  const source = useMediaSource()
  const thumb = episode.thumb ?? episode.grandparentThumb
  return (
    <FocusableCard
      onPress={onPress}
      accessibilityLabel={episode.title}
      radius={radii.md}
      style={styles.episodeCard}
      contentStyle={styles.episodeSurface}
    >
      <View style={styles.episodeRow}>
        <View style={styles.episodeThumb}>
          <Image
            source={source.imageSource(thumb, 240, 136)}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        </View>
        <View style={styles.episodeInfo}>
          <Text style={styles.episodeKicker}>
            S{episode.parentIndex ?? '?'} · E{episode.index ?? '?'}
          </Text>
          <Text style={styles.episodeTitle}>{episode.title}</Text>
          <Text style={styles.episodeSummary} numberOfLines={2}>
            {episode.summary}
          </Text>
        </View>
      </View>
    </FocusableCard>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    centered: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.lg,
    },
    content: {
      paddingBottom: spacing.xxxl,
      paddingTop: spacing.xxl,
    },
    hero: {
      flexDirection: 'row',
      gap: spacing.xxl,
      paddingHorizontal: layout.screenPadding,
    },
    posterFrame: {
      width: 200,
      aspectRatio: 2 / 3,
      borderRadius: radii.md,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    info: {
      flex: 1,
      maxWidth: 640,
    },
    eyebrow: {
      color: colors.accent,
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
    badges: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    badge: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      borderRadius: radii.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    badgeText: {
      color: colors.accent,
      fontSize: fontSize.xs,
      fontWeight: '700',
      letterSpacing: 0.6,
    },
    tagline: {
      marginTop: spacing.md,
      color: colors.accent,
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
    section: {
      marginTop: spacing.xl,
    },
    sectionTitle: {
      marginLeft: layout.screenPadding,
      marginBottom: spacing.xs,
      color: colors.text,
      fontSize: fontSize.lg,
      fontWeight: '700',
    },
    episodeCard: {
      marginHorizontal: layout.screenPadding,
      marginBottom: spacing.md,
    },
    episodeSurface: {
      backgroundColor: colors.surface,
    },
    episodeRow: {
      flexDirection: 'row',
      gap: spacing.lg,
      padding: spacing.md,
    },
    episodeThumb: {
      width: 160,
      height: 90,
      borderRadius: radii.sm,
      overflow: 'hidden',
      backgroundColor: colors.surfaceRaised,
    },
    episodeInfo: {
      flex: 1,
      justifyContent: 'center',
    },
    episodeKicker: {
      color: colors.accent,
      fontSize: fontSize.xs,
      fontWeight: '700',
      letterSpacing: 1,
    },
    episodeTitle: {
      marginTop: 2,
      color: colors.text,
      fontSize: fontSize.md,
      fontWeight: '700',
    },
    episodeSummary: {
      marginTop: spacing.xs,
      color: colors.textMuted,
      fontSize: fontSize.sm,
      lineHeight: 18,
    },
    error: {
      color: colors.textMuted,
      fontSize: fontSize.md,
      marginHorizontal: layout.screenPadding,
    },
  }),
)
