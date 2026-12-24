import { StyleSheet, Text, View } from 'react-native'
import { fontSize, layout, spacing, themedStyles } from '@/theme'

export function ScreenHeader({ eyebrow, title }: { eyebrow?: string; title: string }) {
  const styles = useStyles()
  return (
    <View style={styles.header}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
      <Text style={styles.title}>{title}</Text>
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    header: {
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.xxl,
      paddingBottom: spacing.md,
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
  }),
)
