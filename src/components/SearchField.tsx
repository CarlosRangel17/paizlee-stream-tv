import { useRef, useState } from 'react'
import { StyleSheet, TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FocusableCard } from '@/components/FocusableCard'
import { fontSize, radii, spacing, themedStyles, useColors } from '@/theme'

interface SearchFieldProps {
  value: string
  onChangeText: (value: string) => void
  onSubmit?: () => void
  hasTVPreferredFocus?: boolean
}

/**
 * D-pad target that opens the Android TV system keyboard on Select.
 * The TextInput stays non-focusable until then so it cannot trap directional focus.
 */
export function SearchField({ value, onChangeText, onSubmit, hasTVPreferredFocus }: SearchFieldProps) {
  const styles = useStyles()
  const colors = useColors()
  const inputRef = useRef<TextInput>(null)
  const [editing, setEditing] = useState(false)

  const startEditing = () => {
    setEditing(true)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  return (
    <FocusableCard
      onPress={startEditing}
      hasTVPreferredFocus={hasTVPreferredFocus}
      accessibilityLabel="Search movies and TV shows"
      radius={radii.md}
      style={styles.card}
      contentStyle={styles.surface}
    >
      {({ focused }) => (
        <View style={styles.row}>
          <Ionicons name="search" size={22} color={focused || editing ? colors.accent : colors.textMuted} />
          <TextInput
            ref={inputRef}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={() => {
              setEditing(false)
              onSubmit?.()
            }}
            onBlur={() => setEditing(false)}
            placeholder="Movies, shows, actors, directors"
            placeholderTextColor={colors.textDim}
            editable={editing}
            focusable={editing}
            showSoftInputOnFocus
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            underlineColorAndroid="transparent"
            style={styles.input}
          />
        </View>
      )}
    </FocusableCard>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    card: {
      flex: 1,
    },
    surface: {
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: 44,
    },
    input: {
      flex: 1,
      color: colors.text,
      fontSize: fontSize.lg,
      paddingVertical: spacing.sm,
    },
  }),
)
