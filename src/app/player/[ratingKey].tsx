import { useCallback, useEffect, useRef, useState } from 'react'
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import Video, { ViewType, type OnLoadData, type OnProgressData, type VideoRef } from 'react-native-video'
import { useTVEventHandler, type HWEvent } from 'react-native'
import { PlayerOsd } from '@/components/PlayerOsd'
import { TVButton } from '@/components/TVButton'
import { isAbortError } from '@/config/plex'
import { useMediaSource } from '@/context/SessionContext'
import type { PlaybackState, PlaybackStream } from '@/services/mediaSource'
import { colors, fontSize, spacing } from '@/theme'

const CONTROLS_HIDE_MS = 4_000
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
  const videoRef = useRef<VideoRef>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reportTimer = useRef<ReturnType<typeof setInterval> | null>(null)

  const [stream, setStream] = useState<PlaybackStream | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [paused, setPaused] = useState(false)
  const [buffering, setBuffering] = useState(true)
  const [osdVisible, setOsdVisible] = useState(true)
  const [scrubbing, setScrubbing] = useState(false)
  const [positionMs, setPositionMs] = useState(0)
  const [durationMs, setDurationMs] = useState(0)
  const [playerError, setPlayerError] = useState<string | null>(null)

  const pausedRef = useRef(paused)
  const osdVisibleRef = useRef(osdVisible)
  const scrubbingRef = useRef(scrubbing)
  const positionRef = useRef(positionMs)
  const durationRef = useRef(durationMs)
  const streamRef = useRef(stream)

  useEffect(() => {
    pausedRef.current = paused
    osdVisibleRef.current = osdVisible
    scrubbingRef.current = scrubbing
    positionRef.current = positionMs
    durationRef.current = durationMs
    streamRef.current = stream
  }, [paused, osdVisible, scrubbing, positionMs, durationMs, stream])

  const report = useCallback(
    (state: PlaybackState) => {
      const current = streamRef.current
      if (!current) return
      void source.reportProgress(current.ratingKey, state, positionRef.current, durationRef.current || current.durationMs)
    },
    [source],
  )

  const pokeControls = useCallback(() => {
    setOsdVisible(true)
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => {
      if (!pausedRef.current) setOsdVisible(false)
    }, CONTROLS_HIDE_MS)
  }, [])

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
    source
      .getPlaybackStream(ratingKey, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return
        setStream(next)
        setDurationMs(next.durationMs)
        setPositionMs(next.startOffsetMs)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return
        setLoadError(err instanceof Error ? err.message : 'Could not start playback.')
      })
    return () => controller.abort()
  }, [ratingKey, source])

  useEffect(() => {
    hideTimer.current = setTimeout(() => {
      if (!pausedRef.current) setOsdVisible(false)
    }, CONTROLS_HIDE_MS)
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current)
    }
  }, [])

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
      if (osdVisibleRef.current) {
        setOsdVisible(false)
        return true
      }
      exitPlayback()
      return true
    })
    return () => sub.remove()
  }, [exitPlayback])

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
        if (!osdVisibleRef.current) {
          pokeControls()
          return
        }
        pokeControls()
        if (scrubbingRef.current && type === 'left') seekTo(positionRef.current - SCRUB_STEP_MS)
        if (scrubbingRef.current && type === 'right') seekTo(positionRef.current + SCRUB_STEP_MS)
      }
    },
    [exitPlayback, pokeControls, report, seekTo, togglePlay],
  )
  useTVEventHandler(onTVEvent)

  if (loadError || playerError) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Text style={styles.error}>{loadError ?? playerError}</Text>
        <TVButton label="Back" icon="arrow-back" onPress={exitPlayback} hasTVPreferredFocus />
      </View>
    )
  }

  if (!stream) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator size="large" color={colors.goldBright} />
      </View>
    )
  }

  const isHls = stream.url.includes('.m3u8')

  return (
    <View style={styles.screen}>
      <Video
        ref={videoRef}
        source={{
          uri: stream.url,
          headers: stream.headers,
          type: isHls ? 'm3u8' : undefined,
          startPosition: stream.startOffsetMs,
        }}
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
          if (stream.startOffsetMs > 0) videoRef.current?.seek(stream.startOffsetMs / 1000)
        }}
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
          <ActivityIndicator size="large" color={colors.goldBright} />
        </View>
      ) : null}

      {osdVisible ? (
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
          onBack={exitPlayback}
          onScrubFocus={() => setScrubbing(true)}
          onScrubBlur={() => setScrubbing(false)}
        />
      ) : (
        <Pressable style={StyleSheet.absoluteFill} onPress={pokeControls} hasTVPreferredFocus />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000',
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
})
