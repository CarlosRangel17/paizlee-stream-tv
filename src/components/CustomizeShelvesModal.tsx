import { useState, type ComponentProps } from 'react'
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FocusableCard } from '@/components/FocusableCard'
import { TVButton } from '@/components/TVButton'
import { TVFocusGuide } from '@/components/TVFocusGuide'
import { TVTextInput } from '@/components/TVTextInput'
import {
  DEFAULT_SHELVES,
  SHELF_SOURCE_LABELS,
  SHELF_SOURCE_TYPES,
  type Shelf,
  type ShelfSourceType,
} from '@/services/shelves'
import { fontSize, radii, spacing, themedStyles, useColors } from '@/theme'

interface CustomizeShelvesModalProps {
  visible: boolean
  categoryId: string
  categoryLabel: string
  shelves: Shelf[]
  /** `null` restores the defaults for this category. */
  onChange: (shelves: Shelf[] | null) => void
  onClose: () => void
}

const VALUE_HINTS: Record<ShelfSourceType, string> = {
  collection: 'Collection or playlist name',
  actor: 'Actor name, e.g. Jim Carrey',
  genre: 'Genre, e.g. Thriller',
  title: 'Words in the title, comma separated',
  keywords: 'Words, comma separated',
  topRated: '',
  beforeYear: 'Year, e.g. 1990',
}

export function CustomizeShelvesModal({
  visible,
  categoryId,
  categoryLabel,
  shelves,
  onChange,
  onClose,
}: CustomizeShelvesModalProps) {
  const styles = useStyles()
  const [draft, setDraft] = useState<Shelf | null>(null)

  const close = () => {
    setDraft(null)
    onClose()
  }

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= shelves.length) return
    const next = [...shelves]
    ;[next[index], next[target]] = [next[target], next[index]]
    onChange(next)
  }

  const save = (shelf: Shelf) => {
    onChange(shelves.some((s) => s.id === shelf.id) ? shelves.map((s) => (s.id === shelf.id ? shelf : s)) : [...shelves, shelf])
    setDraft(null)
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => (draft ? setDraft(null) : close())}>
      <View style={styles.scrim}>
        <TVFocusGuide autoFocus trapFocusUp trapFocusDown trapFocusLeft trapFocusRight style={styles.card}>
          {draft ? (
            <ShelfForm key={draft.id} initial={draft} onSave={save} onCancel={() => setDraft(null)} />
          ) : (
            <>
              <Text style={styles.title}>Customize {categoryLabel} Shelves</Text>
              <Text style={styles.hint}>
                Saved on this device for this server. To share with friends and guests, create a Plex collection named “
                {categoryLabel}: Your Title”.
              </Text>
              <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
                {shelves.map((shelf, index) => (
                  <View key={shelf.id} style={styles.row}>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {shelf.title}
                      </Text>
                      <Text style={styles.rowMeta} numberOfLines={1}>
                        {SHELF_SOURCE_LABELS[shelf.source.type]}
                        {shelf.source.value ? ` · ${shelf.source.value}` : ''}
                      </Text>
                    </View>
                    <IconButton icon="arrow-up" label={`Move ${shelf.title} up`} onPress={() => move(index, -1)} />
                    <IconButton icon="arrow-down" label={`Move ${shelf.title} down`} onPress={() => move(index, 1)} />
                    <IconButton icon="pencil" label={`Edit ${shelf.title}`} onPress={() => setDraft(shelf)} />
                    <IconButton
                      icon="trash"
                      label={`Remove ${shelf.title}`}
                      onPress={() => onChange(shelves.filter((s) => s.id !== shelf.id))}
                    />
                  </View>
                ))}
              </ScrollView>
              <View style={styles.actions}>
                <TVButton
                  label="Add Shelf"
                  icon="add"
                  variant="primary"
                  size="sm"
                  hasTVPreferredFocus
                  onPress={() =>
                    setDraft({ id: `shelf-${Date.now().toString(36)}`, title: '', source: { type: 'collection', value: '' } })
                  }
                />
                {DEFAULT_SHELVES[categoryId] ? (
                  <TVButton label="Reset to Defaults" icon="refresh" size="sm" onPress={() => onChange(null)} />
                ) : null}
                <TVButton label="Done" icon="checkmark" size="sm" onPress={close} />
              </View>
            </>
          )}
        </TVFocusGuide>
      </View>
    </Modal>
  )
}

function ShelfForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: Shelf
  onSave: (shelf: Shelf) => void
  onCancel: () => void
}) {
  const styles = useStyles()
  const [title, setTitle] = useState(initial.title)
  const [type, setType] = useState<ShelfSourceType>(initial.source.type)
  const [value, setValue] = useState(initial.source.value)

  const needsValue = type !== 'topRated' && type !== 'collection'
  const complete = title.trim().length > 0 && (!needsValue || value.trim().length > 0)

  const submit = () => {
    const sameRule = type === initial.source.type && value.trim() === initial.source.value
    onSave({
      id: initial.id,
      title: title.trim(),
      source: { type, value: type === 'topRated' ? '' : value.trim() || title.trim() },
      // Narrowing belongs to the original rule; a different rule starts clean.
      ratings: sameRule ? initial.ratings : undefined,
      excludeGenres: sameRule ? initial.excludeGenres : undefined,
    })
  }

  return (
    <>
      <Text style={styles.title}>{initial.title ? 'Edit Shelf' : 'New Shelf'}</Text>
      <TVTextInput value={title} onChangeText={setTitle} placeholder="Shelf name" hasTVPreferredFocus maxLength={40} />
      <View style={styles.types}>
        {SHELF_SOURCE_TYPES.map((option) => (
          <FocusableCard
            key={option}
            onPress={() => setType(option)}
            accessibilityLabel={SHELF_SOURCE_LABELS[option]}
            radius={radii.pill}
            contentStyle={[styles.type, option === type && styles.typeSelected]}
          >
            <Text style={[styles.typeText, option === type && styles.typeTextSelected]}>{SHELF_SOURCE_LABELS[option]}</Text>
          </FocusableCard>
        ))}
      </View>
      {type === 'topRated' ? null : <TVTextInput value={value} onChangeText={setValue} placeholder={VALUE_HINTS[type]} />}
      <View style={styles.actions}>
        <TVButton label="Save" icon="checkmark" variant="primary" size="sm" onPress={submit} disabled={!complete} />
        <TVButton label="Cancel" icon="close" size="sm" onPress={onCancel} />
      </View>
    </>
  )
}

function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name']
  label: string
  onPress: () => void
}) {
  const styles = useStyles()
  const colors = useColors()
  return (
    <FocusableCard onPress={onPress} accessibilityLabel={label} radius={radii.sm} contentStyle={styles.iconButton}>
      {({ focused }) => <Ionicons name={icon} size={16} color={focused ? colors.accent : colors.text} />}
    </FocusableCard>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    scrim: {
      flex: 1,
      backgroundColor: colors.overlay,
      alignItems: 'center',
      justifyContent: 'center',
    },
    card: {
      width: 620,
      maxHeight: '92%',
      padding: spacing.xl,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      gap: spacing.md,
    },
    title: {
      color: colors.text,
      fontSize: fontSize.xl,
      fontWeight: '800',
    },
    hint: {
      color: colors.textMuted,
      fontSize: fontSize.xs,
    },
    list: {
      flexGrow: 0,
      flexShrink: 1,
    },
    listContent: {
      gap: spacing.xs,
      padding: spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    rowText: {
      flex: 1,
    },
    rowTitle: {
      color: colors.text,
      fontSize: fontSize.md,
      fontWeight: '700',
    },
    rowMeta: {
      color: colors.textMuted,
      fontSize: fontSize.xs,
    },
    iconButton: {
      width: 32,
      height: 30,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceRaised,
    },
    actions: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    types: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    type: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.border,
    },
    typeSelected: {
      borderColor: colors.secondary,
    },
    typeText: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
      fontWeight: '700',
    },
    typeTextSelected: {
      color: colors.highlight,
    },
  }),
)
