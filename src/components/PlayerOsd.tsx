import { useEffect, useRef, type ComponentProps, type Ref } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FocusableCard } from '@/components/FocusableCard'
import { TVFocusGuide } from '@/components/TVFocusGuide'
import { formatClock } from '@/lib/library'
import { fontSize, radii, spacing, themedStyles, useColors } from '@/theme'

interface PlayerOsdProps {
  title: string
  subtitle: string
  paused: boolean
  positionMs: number
  durationMs: number
  scrubbing: boolean
  onTogglePlay: () => void
  onRewind: () => void
  onForward: () => void
  onRestart: () => void
  onSubtitles: () => void
  onBack: () => void
  onScrubFocus: () => void
  onScrubBlur: () => void
}

export function PlayerOsd({
  title,
  subtitle,
  paused,
  positionMs,
  durationMs,
  scrubbing,
  onTogglePlay,
  onRewind,
  onForward,
  onRestart,
  onSubtitles,
  onBack,
  onScrubFocus,
  onScrubBlur,
}: PlayerOsdProps) {
  const styles = useStyles()
  const playRef = useRef<View>(null)
  const progress = durationMs > 0 ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0
  const remainingMs = Math.max(0, durationMs - positionMs)

  // Every wake lands on Play/Pause, even though the view that had focus is only now going away.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const node = playRef.current as (View & { requestTVFocus?: () => void }) | null
      node?.requestTVFocus?.()
    })
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.bottom}>
        <View style={styles.times}>
          <Text style={styles.time}>{formatClock(positionMs / 1000)}</Text>
          <Text style={styles.time}>-{formatClock(remainingMs / 1000)}</Text>
        </View>

        <FocusableCard
          onFocus={onScrubFocus}
          onBlur={onScrubBlur}
          accessibilityLabel="Playback progress"
          radius={radii.pill}
          contentStyle={[styles.scrubSurface, scrubbing && styles.scrubSurfaceActive]}
        >
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </FocusableCard>
        <Text style={styles.scrubHint}>{scrubbing ? 'Left / Right to scrub' : 'Focus the bar to scrub'}</Text>

        <TVFocusGuide autoFocus style={styles.controls}>
          <OsdButton icon="play-back" label="−15s" onPress={onRewind} />
          <OsdButton
            ref={playRef}
            icon={paused ? 'play' : 'pause'}
            label={paused ? 'Play' : 'Pause'}
            onPress={onTogglePlay}
            primary
            preferred
          />
          <OsdButton icon="play-forward" label="+30s" onPress={onForward} />
          <OsdButton icon="logo-closed-captioning" label="Subtitles" onPress={onSubtitles} />
          <OsdButton icon="refresh" label="Restart" onPress={onRestart} />
          <OsdButton icon="arrow-back" label="Back" onPress={onBack} />
        </TVFocusGuide>
      </View>
    </View>
  )
}

function OsdButton({
  icon,
  label,
  onPress,
  primary,
  preferred,
  ref,
}: {
  icon: ComponentProps<typeof Ionicons>['name']
  label: string
  onPress: () => void
  primary?: boolean
  preferred?: boolean
  ref?: Ref<View>
}) {
  const styles = useStyles()
  const colors = useColors()
  return (
    <FocusableCard
      ref={ref}
      onPress={onPress}
      hasTVPreferredFocus={preferred}
      accessibilityLabel={label}
      radius={radii.md}
      contentStyle={[styles.button, primary && styles.buttonPrimary]}
    >
      {({ focused }) => (
        <View style={styles.buttonInner}>
          <Ionicons
            name={icon}
            size={primary ? 28 : 22}
            color={primary ? colors.onAccent : focused ? colors.accent : colors.text}
          />
          <Text style={[styles.buttonLabel, primary && styles.buttonLabelPrimary]}>{label}</Text>
        </View>
      )}
    </FocusableCard>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    wrap: {
      ...StyleSheet.absoluteFill,
      justifyContent: 'space-between',
      backgroundColor: colors.osdScrim,
      paddingHorizontal: spacing.xxxl,
      paddingVertical: spacing.xxl,
    },
    header: {
      gap: spacing.xs,
    },
    title: {
      color: colors.text,
      fontSize: fontSize.xxl,
      fontWeight: '800',
    },
    subtitle: {
      color: colors.accent,
      fontSize: fontSize.md,
      fontWeight: '600',
    },
    bottom: {
      gap: spacing.md,
    },
    times: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    time: {
      color: colors.text,
      fontSize: fontSize.sm,
      fontWeight: '700',
    },
    scrubSurface: {
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    scrubSurfaceActive: {
      borderColor: colors.accent,
    },
    track: {
      height: 8,
      borderRadius: 4,
      backgroundColor: colors.border,
      overflow: 'hidden',
    },
    fill: {
      height: '100%',
      backgroundColor: colors.progress,
    },
    scrubHint: {
      color: colors.textDim,
      fontSize: fontSize.xs,
    },
    controls: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    button: {
      minWidth: 104,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    buttonPrimary: {
      backgroundColor: colors.accent,
      borderColor: colors.accent,
      minWidth: 128,
    },
    buttonInner: {
      alignItems: 'center',
      gap: spacing.xs,
    },
    buttonLabel: {
      color: colors.text,
      fontSize: fontSize.sm,
      fontWeight: '700',
    },
    buttonLabelPrimary: {
      color: colors.onAccent,
    },
  }),
)
