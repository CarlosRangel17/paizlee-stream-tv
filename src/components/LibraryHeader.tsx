import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { formatItemCount } from '@/lib/library'
import { fontSize, radii, spacing, themedStyles, useColors } from '@/theme'

interface LibraryHeaderProps {
  title: string
  eyebrow: string
  /** Hidden until the library has loaded. */
  count: number | null
  sortLabel: string
  action?: ReactNode
}

/** Single-row header: every dp saved here goes to the poster grid. */
export function LibraryHeader({ title, eyebrow, count, sortLabel, action }: LibraryHeaderProps) {
  const styles = useStyles()
  const colors = useColors()
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{title}</Text>
      {count !== null ? (
        <>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{formatItemCount(count)}</Text>
          </View>
          <View style={styles.sort}>
            <Ionicons name="swap-vertical" size={14} color={colors.secondary} />
            <Text style={styles.sortText}>{sortLabel}</Text>
          </View>
        </>
      ) : null}
      <Text style={styles.eyebrow} numberOfLines={1}>
        {eyebrow.toUpperCase()}
      </Text>
      {action}
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      height: 52,
      paddingTop: spacing.sm,
      paddingLeft: spacing.xl + 4,
      paddingRight: spacing.sm,
    },
    title: {
      color: colors.text,
      fontSize: fontSize.xl,
      fontWeight: '800',
    },
    badge: {
      borderRadius: radii.pill,
      borderWidth: 1,
      borderColor: colors.secondary,
      paddingHorizontal: spacing.md,
      paddingVertical: 2,
    },
    badgeText: {
      color: colors.highlight,
      fontSize: fontSize.xs,
      fontWeight: '700',
    },
    sort: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    sortText: {
      color: colors.textMuted,
      fontSize: fontSize.xs,
      fontWeight: '700',
    },
    eyebrow: {
      flex: 1,
      textAlign: 'right',
      color: colors.accent,
      fontSize: fontSize.xs,
      fontWeight: '700',
      letterSpacing: 2,
    },
  }),
)
