import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
  type HWEvent,
  useTVEventHandler as useNativeTVEventHandler,
} from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import Video, {
  ViewType,
  type ISO639_1,
  type OnLoadData,
  type OnProgressData,
  type SelectedTrackType,
  type TextTrackType,
  type VideoRef,
} from 'react-native-video'
import { PlayerOsd } from '@/components/PlayerOsd'
import { SubtitlePicker } from '@/components/SubtitlePicker'
import { TVButton } from '@/components/TVButton'
import { isAbortError } from '@/config/plex'
import { useMediaSource } from '@/context/SessionContext'
import {
  SIDECAR_PREFIX,
  defaultSubtitle,
  mergeNativeTracks,
  needsBurnIn,
  subtitleSelection,
  type NativeTextTrack,
  type SubtitleOption,
} from '@/lib/subtitles'
import type { PlaybackOptions, PlaybackState, PlaybackStream } from '@/services/mediaSource'
import { fontSize, spacing, themedStyles, useColors } from '@/theme'

const CONTROLS_HIDE_MS = 4_000
const useTVEventHandler = typeof useNativeTVEventHandler === 'function' ? useNativeTVEventHandler : () => undefined
const PROGRESS_REPORT_MS = 10_000
const REWIND_MS = 15_000
const FORWARD_MS = 30_000
const SCRUB_STEP_MS = 10_000

function paramOf(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? ''
  return value ?? ''
}

export default function PlayerScreen() {
  const params = useLocalSearchParams<{ ratingKey: string | string[] }>()
  const ratingKey = paramOf(params.ratingKey)
  const source = useMediaSource()
  const styles = useStyles()
  const colors = useColors()
  const videoRef = useRef<VideoRef>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reportTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const [stream, setStream] = useState<PlaybackStream | null>(null)
  /** Null for the first load; set when the stream has to be rebuilt for a subtitle change. */
  const [request, setRequest] = useState<PlaybackOptions | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [paused, setPaused] = useState(false)
  const [buffering, setBuffering] = useState(true)
  const [osdVisible, setOsdVisible] = useState(true)
  const [scrubbing, setScrubbing] = useState(false)
  const [positionMs, setPositionMs] = useState(0)
  const [durationMs, setDurationMs] = useState(0)
  const [playerError, setPlayerError] = useState<string | null>(null)
  const [nativeTracks, setNativeTracks] = useState<NativeTextTrack[] | null>(null)
  const [subtitleId, setSubtitleId] = useState<string | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)

  const osdShowing = osdVisible && stream !== null && !loadError && !playerError

  const pausedRef = useRef(paused)
  const osdShowingRef = useRef(osdShowing)
  const scrubbingRef = useRef(scrubbing)
  const positionRef = useRef(positionMs)
  const durationRef = useRef(durationMs)
  const streamRef = useRef(stream)
  const pickerOpenRef = useRef(pickerOpen)
  const choseSubtitleRef = useRef(false)

  useEffect(() => {
    pausedRef.current = paused
    osdShowingRef.current = osdShowing
    scrubbingRef.current = scrubbing
    positionRef.current = positionMs
    durationRef.current = durationMs
    streamRef.current = stream
    pickerOpenRef.current = pickerOpen
  }, [paused, osdShowing, scrubbing, positionMs, durationMs, stream, pickerOpen])

  const report = useCallback(
    (state: PlaybackState) => {
      const current = streamRef.current
      if (!current) return
      void source.reportProgress(current.ratingKey, state, positionRef.current, durationRef.current || current.durationMs)
    },
    [source],
  )

  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => {
      if (!pausedRef.current && !pickerOpenRef.current) setOsdVisible(false)
    }, CONTROLS_HIDE_MS)
  }, [])

  const pokeControls = useCallback(() => {
    setOsdVisible(true)
    scheduleHide()
  }, [scheduleHide])

  /** Brings the hidden OSD back, with focus on the control bar rather than the scrubber. */
  const wakeControls = useCallback(() => {
    setScrubbing(false)
    pokeControls()
  }, [pokeControls])

  const seekTo = useCallback(
    (nextMs: number) => {
      const max = durationRef.current > 0 ? Math.max(0, durationRef.current - 500) : nextMs
      const clamped = Math.min(max, Math.max(0, nextMs))
      videoRef.current?.seek(clamped / 1000)
      setPositionMs(clamped)
      pokeControls()
    },
    [pokeControls],
  )

  const togglePlay = useCallback(() => {
    setPaused((prev) => {
      const next = !prev
      report(next ? 'paused' : 'playing')
      return next
    })
    pokeControls()
  }, [pokeControls, report])

  const exitPlayback = useCallback(() => {
    report('stopped')
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }, [report])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    const load = async (): Promise<{ next: PlaybackStream; preferred?: SubtitleOption }> => {
      if (request) return { next: await source.getPlaybackStream(ratingKey, signal, request) }
      const next = await source.getPlaybackStream(ratingKey, signal)
      const preferred = defaultSubtitle(next.subtitles)
      if (!preferred || !needsBurnIn(preferred, next.directPlayable, false)) return { next, preferred }
      try {
        const burned = await source.getPlaybackStream(ratingKey, signal, { burnSubtitleId: preferred.plexStreamId })
        return { next: burned, preferred }
      } catch (err) {
        if (signal.aborted) throw err
        return { next } // Playing without subtitles beats not playing.
      }
    }

    load()
      .then(({ next, preferred }) => {
        if (signal.aborted) return
        setStream(next)
        setDurationMs(next.durationMs)
        setPositionMs(next.startOffsetMs)
        if (!request) setSubtitleId(preferred?.id ?? null)
      })
      .catch((err: unknown) => {
        if (signal.aborted || isAbortError(err)) return
        setLoadError(err instanceof Error ? err.message : 'Could not start playback.')
      })
    return () => controller.abort()
  }, [ratingKey, request, source])

  useEffect(() => {
    if (!stream) return
    return () => source.releaseStream(stream)
  }, [source, stream])

  useEffect(() => {
    scheduleHide()
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
  }, [scheduleHide])

  useEffect(() => {
    reportTimer.current = setInterval(() => {
      if (!pausedRef.current) report('playing')
    }, PROGRESS_REPORT_MS)
    return () => {
      if (reportTimer.current) clearInterval(reportTimer.current)
      report('stopped')
    }
  }, [report])

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pickerOpenRef.current) {
        setPickerOpen(false)
        pokeControls()
        return true
      }
      if (osdShowingRef.current) {
        setOsdVisible(false)
        return true
      }
      exitPlayback()
      return true
    })
    return () => sub.remove()
  }, [exitPlayback, pokeControls])

  const onTVEvent = useCallback(
    (event: HWEvent) => {
      if (event.eventKeyAction === 1) return
      const type = event.eventType
      if (type === 'playPause' || type === 'play' || type === 'pause') {
        if (type === 'play') setPaused(false)
        else if (type === 'pause') {
          setPaused(true)
          report('paused')
        } else togglePlay()
        pokeControls()
        return
      }
      if (type === 'fastForward') {
        seekTo(positionRef.current + FORWARD_MS)
        return
      }
      if (type === 'rewind') {
        seekTo(positionRef.current - REWIND_MS)
        return
      }
      if (type === 'stop') {
        exitPlayback()
        return
      }
      if (type === 'up' || type === 'down' || type === 'left' || type === 'right' || type === 'select') {
        if (!osdShowingRef.current) {
          wakeControls()
          return
        }
        pokeControls()
        if (scrubbingRef.current && type === 'left') seekTo(positionRef.current - SCRUB_STEP_MS)
        if (scrubbingRef.current && type === 'right') seekTo(positionRef.current + SCRUB_STEP_MS)
      }
    },
    [exitPlayback, pokeControls, report, seekTo, togglePlay, wakeControls],
  )
  useTVEventHandler(onTVEvent)

  const directPlay = Boolean(stream?.directPlayable) && stream?.burnedSubtitleId === undefined
  const subtitleOptions = useMemo(
    () => mergeNativeTracks(stream?.subtitles ?? [], nativeTracks ?? [], directPlay),
    [directPlay, nativeTracks, stream],
  )

  const selection = subtitleSelection(
    subtitleOptions.find((option) => option.id === subtitleId),
    stream?.burnedSubtitleId,
  )
  const selectionValue = 'value' in selection ? selection.value : undefined
  // Both objects must keep their identity between progress ticks: the native player
  // reapplies a changed track selection, and reloads when sideloaded tracks are re-sent.
  const selectedTextTrack = useMemo(
    () => ({ type: selection.type as SelectedTrackType, value: selectionValue }),
    [selection.type, selectionValue],
  )
  const videoSource = useMemo(() => {
    if (!stream) return undefined
    const textTracks = stream.subtitles.flatMap((option) =>
      option.sidecar
        ? [
            {
              title: `${SIDECAR_PREFIX}${option.plexStreamId}`,
              language: (option.languageCode || 'und') as ISO639_1,
              type: option.sidecar.mimeType as TextTrackType,
              uri: option.sidecar.uri,
            },
          ]
        : [],
    )
    return {
      uri: stream.url,
      headers: stream.headers,
      type: stream.url.includes('.m3u8') ? 'm3u8' : undefined,
      startPosition: stream.startOffsetMs,
      textTracks: textTracks.length ? textTracks : undefined,
    }
  }, [stream])

  const burnsIn = (option: SubtitleOption) =>
    stream !== null && needsBurnIn(option, stream.directPlayable, directPlay && nativeTracks !== null)

  const chooseSubtitle = (option: SubtitleOption | null) => {
    choseSubtitleRef.current = true
    setPickerOpen(false)
    setSubtitleId(option?.id ?? null)
    const burnSubtitleId = option && burnsIn(option) ? option.plexStreamId : undefined
    if (burnSubtitleId === stream?.burnedSubtitleId) {
      pokeControls()
      return
    }
    setStream(null)
    setNativeTracks(null)
    setBuffering(true)
    setRequest({ burnSubtitleId, startOffsetMs: positionRef.current })
    pokeControls()
  }

  const receiveTracks = (tracks: NativeTextTrack[]) => {
    setNativeTracks(tracks)
    // Without server metadata (Demo Mode), the default has to come from the player's own list.
    if (choseSubtitleRef.current || stream?.subtitles.length) return
    const preferred = defaultSubtitle(mergeNativeTracks([], tracks, true))
    if (preferred) setSubtitleId(preferred.id)
  }

  if (loadError || playerError) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Text style={styles.error}>{loadError ?? playerError}</Text>
        <TVButton label="Back" icon="arrow-back" onPress={exitPlayback} hasTVPreferredFocus />
      </View>
    )
  }

  if (!stream || !videoSource) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.accent} />
      </View>
    )
  }

  return (
    <View style={styles.screen}>
      <Video
        ref={videoRef}
        source={videoSource}
        selectedTextTrack={selectedTextTrack}
        style={StyleSheet.absoluteFill}
        resizeMode="contain"
        paused={paused}
        controls={false}
        focusable={false}
        viewType={ViewType.SURFACE}
        progressUpdateInterval={250}
        preventsDisplaySleepDuringVideoPlayback
        onLoad={(data: OnLoadData) => {
          const loadedDuration = data.duration > 0 ? Math.round(data.duration * 1000) : stream.durationMs
          setDurationMs(loadedDuration)
          setBuffering(false)
          receiveTracks(data.textTracks ?? [])
          if (stream.startOffsetMs > 0) videoRef.current?.seek(stream.startOffsetMs / 1000)
        }}
        onTextTracks={(data) => receiveTracks(data.textTracks)}
        onProgress={(data: OnProgressData) => {
          setPositionMs(Math.round(data.currentTime * 1000))
        }}
        onBuffer={({ isBuffering }) => setBuffering(isBuffering)}
        onEnd={() => {
          setPositionMs(durationRef.current)
          report('stopped')
          exitPlayback()
        }}
        onError={() => {
          setBuffering(false)
          setPlayerError('This stream could not be played. Check the server connection and try again.')
        }}
      />

      {buffering ? (
        <View style={styles.buffering} pointerEvents="none">
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : null}

      {osdShowing ? (
        <PlayerOsd
          title={stream.title}
          subtitle={stream.subtitle}
          paused={paused}
          positionMs={positionMs}
          durationMs={durationMs || stream.durationMs}
          scrubbing={scrubbing}
          onTogglePlay={togglePlay}
          onRewind={() => seekTo(positionRef.current - REWIND_MS)}
          onForward={() => seekTo(positionRef.current + FORWARD_MS)}
          onRestart={() => seekTo(0)}
          onSubtitles={() => setPickerOpen(true)}
          onBack={exitPlayback}
          onScrubFocus={() => setScrubbing(true)}
          onScrubBlur={() => setScrubbing(false)}
        />
      ) : (
        <Pressable style={StyleSheet.absoluteFill} onPress={wakeControls} hasTVPreferredFocus />
      )}

      {pickerOpen ? (
        <SubtitlePicker
          options={subtitleOptions}
          selectedId={subtitleId}
          burnsIn={burnsIn}
          onSelect={chooseSubtitle}
          onClose={() => {
            setPickerOpen(false)
            pokeControls()
          }}
        />
      ) : null}
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.video,
    },
    centered: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.lg,
      backgroundColor: colors.canvas,
    },
    error: {
      color: colors.textMuted,
      fontSize: fontSize.md,
      textAlign: 'center',
      paddingHorizontal: spacing.xxl,
    },
    buffering: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
  }),
)
