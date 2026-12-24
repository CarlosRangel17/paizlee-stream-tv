import { ScrollView, StyleSheet, Text } from 'react-native'
import { FocusableCard } from '@/components/FocusableCard'
import { TVFocusGuide } from '@/components/TVFocusGuide'
import { fontSize, layout, radii, spacing, themedStyles } from '@/theme'
import type { CatalogPill } from '@/lib/library'

interface FilterPillsProps {
  pills: CatalogPill[]
  value: string
  onChange: (id: string) => void
  preferFirst?: boolean
  /** Tighter vertical padding for the dense library screens. */
  compact?: boolean
}

export function FilterPills({ pills, value, onChange, preferFirst, compact }: FilterPillsProps) {
  const styles = useStyles()
  return (
    <TVFocusGuide autoFocus style={styles.guide}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.row, compact && styles.rowCompact]}
        style={styles.scroll}
      >
        {pills.map((pill, index) => {
          const selected = pill.id === value
          return (
            <FocusableCard
              key={pill.id}
              onPress={() => onChange(pill.id)}
              hasTVPreferredFocus={preferFirst && index === 0}
              accessibilityLabel={pill.label}
              radius={radii.pill}
              contentStyle={[styles.pill, compact && styles.pillCompact, selected && styles.pillSelected]}
            >
              {({ focused }) => (
                <Text style={[styles.label, selected && styles.labelSelected, focused && styles.labelFocused]}>{pill.label}</Text>
              )}
            </FocusableCard>
          )
        })}
      </ScrollView>
    </TVFocusGuide>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    guide: {
      flexGrow: 0,
    },
    scroll: {
      flexGrow: 0,
    },
    row: {
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.sm,
      gap: spacing.sm,
      alignItems: 'center',
    },
    rowCompact: {
      paddingLeft: spacing.xl,
      paddingRight: spacing.sm,
      paddingVertical: spacing.xs,
    },
    pillCompact: {
      paddingVertical: 6,
    },
    pill: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    pillSelected: {
      backgroundColor: colors.surfaceRaised,
      borderColor: colors.secondary,
    },
    label: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      fontWeight: '700',
    },
    labelSelected: {
      color: colors.text,
    },
    labelFocused: {
      color: colors.accent,
    },
  }),
)
