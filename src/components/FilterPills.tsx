import { ScrollView, StyleSheet, Text, TVFocusGuideView } from 'react-native'
import { FocusableCard } from '@/components/FocusableCard'
import { colors, fontSize, layout, radii, spacing } from '@/theme'
import type { CatalogPill } from '@/lib/library'

interface FilterPillsProps {
  pills: CatalogPill[]
  value: string
  onChange: (id: string) => void
  preferFirst?: boolean
}

export function FilterPills({ pills, value, onChange, preferFirst }: FilterPillsProps) {
  return (
    <TVFocusGuideView autoFocus style={styles.guide}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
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
              contentStyle={[styles.pill, selected && styles.pillSelected]}
            >
              {({ focused }) => (
                <Text style={[styles.label, selected && styles.labelSelected, focused && styles.labelFocused]}>{pill.label}</Text>
              )}
            </FocusableCard>
          )
        })}
      </ScrollView>
    </TVFocusGuideView>
  )
}

const styles = StyleSheet.create({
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
  pill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pillSelected: {
    backgroundColor: colors.cardRaised,
    borderColor: colors.plum,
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
    color: colors.goldBright,
  },
})
