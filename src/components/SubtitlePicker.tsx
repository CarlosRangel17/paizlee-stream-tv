import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FocusableCard } from '@/components/FocusableCard'
import { TVFocusGuide } from '@/components/TVFocusGuide'
import type { SubtitleOption } from '@/lib/subtitles'
import { fontSize, radii, spacing, themedStyles, useColors } from '@/theme'

interface SubtitlePickerProps {
  options: SubtitleOption[]
  selectedId: string | null
  /** True when picking this option restarts the stream with it burned in. */
  burnsIn: (option: SubtitleOption) => boolean
  onSelect: (option: SubtitleOption | null) => void
  onClose: () => void
}

export function SubtitlePicker({ options, selectedId, burnsIn, onSelect, onClose }: SubtitlePickerProps) {
  const styles = useStyles()
  const hasSelection = options.some((option) => option.id === selectedId)

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <TVFocusGuide autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={styles.panel}>
          <Text style={styles.title}>Subtitles</Text>
          <ScrollView contentContainerStyle={styles.list}>
            <Row label="Off" selected={!hasSelection} onPress={() => onSelect(null)} />
            {options.map((option) => (
              <Row
                key={option.id}
                label={option.language}
                detail={[option.detail, burnsIn(option) ? 'Burned in by the server' : null].filter(Boolean).join(' · ')}
                badges={[
                  option.format,
                  option.forced ? 'FORCED' : null,
                  option.sdh ? 'SDH' : null,
                  option.external ? 'EXTERNAL' : null,
                ].filter((badge): badge is string => Boolean(badge))}
                selected={option.id === selectedId}
                onPress={() => onSelect(option)}
              />
            ))}
          </ScrollView>
          {options.length === 0 ? <Text style={styles.empty}>No subtitle tracks found for this title.</Text> : null}
        </TVFocusGuide>
      </View>
    </Modal>
  )
}

function Row({
  label,
  detail,
  badges = [],
  selected,
  onPress,
}: {
  label: string
  detail?: string
  badges?: string[]
  selected: boolean
  onPress: () => void
}) {
  const styles = useStyles()
  const colors = useColors()
  return (
    <FocusableCard
      onPress={onPress}
      hasTVPreferredFocus={selected}
      accessibilityLabel={[label, ...badges].join(' ')}
      radius={radii.md}
      contentStyle={[styles.row, selected && styles.rowSelected]}
    >
      <View style={styles.check}>
        {selected ? <Ionicons name="checkmark" size={18} color={colors.accent} /> : null}
      </View>
      <View style={styles.rowText}>
        <Text style={styles.label} numberOfLines={1}>
          {label}
        </Text>
        {detail ? (
          <Text style={styles.detail} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      {badges.map((badge) => (
        <View key={badge} style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ))}
    </FocusableCard>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    scrim: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'flex-end',
      backgroundColor: colors.osdScrim,
    },
    panel: {
      width: 380,
      height: '100%',
      padding: spacing.xl,
      gap: spacing.md,
      backgroundColor: colors.surface,
      borderLeftWidth: 1,
      borderColor: colors.border,
    },
    title: {
      color: colors.text,
      fontSize: fontSize.xl,
      fontWeight: '800',
    },
    list: {
      gap: spacing.xs,
      padding: spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.border,
    },
    rowSelected: {
      borderColor: colors.secondary,
    },
    check: {
      width: 20,
    },
    rowText: {
      flex: 1,
    },
    label: {
      color: colors.text,
      fontSize: fontSize.md,
      fontWeight: '700',
    },
    detail: {
      color: colors.textMuted,
      fontSize: fontSize.xs,
    },
    badge: {
      borderRadius: radii.sm,
      borderWidth: 1,
      borderColor: colors.secondary,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    badgeText: {
      color: colors.highlight,
      fontSize: 10,
      fontWeight: '800',
    },
    empty: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
    },
  }),
)
