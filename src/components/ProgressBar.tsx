import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { themedStyles } from '@/theme'

export function ProgressBar({ progress, style }: { progress: number; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles()
  const pct = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%` as const
  return (
    <View style={[styles.track, style]} accessibilityRole="progressbar">
      <View style={[styles.fill, { width: pct }]} />
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    track: {
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      overflow: 'hidden',
    },
    fill: {
      height: '100%',
      backgroundColor: colors.progress,
    },
  }),
)
