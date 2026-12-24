import { useRef, useState } from 'react'
import { StyleSheet, TextInput } from 'react-native'
import { FocusableCard } from '@/components/FocusableCard'
import { fontSize, radii, spacing, themedStyles, useColors } from '@/theme'

interface TVTextInputProps {
  value: string
  onChangeText: (value: string) => void
  placeholder: string
  hasTVPreferredFocus?: boolean
  maxLength?: number
}

/** A D-pad target that only becomes a real text field (and opens the keyboard) on Select. */
export function TVTextInput({ value, onChangeText, placeholder, hasTVPreferredFocus, maxLength }: TVTextInputProps) {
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
      accessibilityLabel={placeholder}
      radius={radii.md}
      contentStyle={styles.surface}
    >
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={() => setEditing(false)}
        onBlur={() => setEditing(false)}
        placeholder={placeholder}
        placeholderTextColor={colors.textDim}
        selectionColor={colors.accent}
        editable={editing}
        focusable={editing}
        showSoftInputOnFocus
        autoCorrect={false}
        maxLength={maxLength}
        underlineColorAndroid="transparent"
        style={styles.input}
      />
    </FocusableCard>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    surface: {
      backgroundColor: colors.surfaceRaised,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.lg,
      minHeight: 44,
      justifyContent: 'center',
    },
    input: {
      color: colors.text,
      fontSize: fontSize.md,
      paddingVertical: spacing.xs,
    },
  }),
)
