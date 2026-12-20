import type { ComponentProps } from 'react'
import { StyleSheet, Text, TVFocusGuideView, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FocusableCard } from '@/components/FocusableCard'
import { formatClock } from '@/lib/library'
import { colors, focus, fontSize, radii, spacing } from '@/theme'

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
  onBack,
  onScrubFocus,
  onScrubBlur,
}: PlayerOsdProps) {
  const progress = durationMs > 0 ? Math.min(1, Math.max(0, positionMs / durationMs)) : 0
  const remainingMs = Math.max(0, durationMs - positionMs)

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

        <TVFocusGuideView autoFocus style={styles.controls}>
          <OsdButton icon="play-back" label="−15s" onPress={onRewind} />
          <OsdButton
            icon={paused ? 'play' : 'pause'}
            label={paused ? 'Play' : 'Pause'}
            onPress={onTogglePlay}
            primary
            preferred
          />
          <OsdButton icon="play-forward" label="+30s" onPress={onForward} />
          <OsdButton icon="refresh" label="Restart" onPress={onRestart} />
          <OsdButton icon="arrow-back" label="Back" onPress={onBack} />
        </TVFocusGuideView>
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
}: {
  icon: ComponentProps<typeof Ionicons>['name']
  label: string
  onPress: () => void
  primary?: boolean
  preferred?: boolean
}) {
  return (
    <FocusableCard
      onPress={onPress}
      hasTVPreferredFocus={preferred}
      accessibilityLabel={label}
      radius={radii.md}
      contentStyle={[styles.button, primary && styles.buttonPrimary]}
    >
      {({ focused }) => (
        <View style={styles.buttonInner}>
          <Ionicons name={icon} size={primary ? 28 : 22} color={primary ? colors.canvas : focused ? colors.goldBright : colors.text} />
          <Text style={[styles.buttonLabel, primary && styles.buttonLabelPrimary]}>{label}</Text>
        </View>
      )}
    </FocusableCard>
  )
}

const styles = StyleSheet.create({
  wrap: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    backgroundColor: 'rgba(12, 10, 18, 0.42)',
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
    color: colors.goldBright,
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
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  scrubSurfaceActive: {
    borderColor: focus.ringColor,
  },
  track: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.goldBright,
  },
  scrubHint: {
    color: colors.textDim,
    fontSize: fontSize.xs,
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
    marginTop: spacing.sm,
  },
  button: {
    minWidth: 108,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonPrimary: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
    minWidth: 132,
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
    color: colors.canvas,
  },
})
