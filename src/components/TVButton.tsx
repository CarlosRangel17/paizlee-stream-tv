import type { ComponentProps } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FocusableCard } from '@/components/FocusableCard'
import { fontSize, radii, spacing, themedStyles, useColors } from '@/theme'

interface TVButtonProps {
  label: string
  onPress?: () => void
  variant?: 'primary' | 'secondary'
  icon?: ComponentProps<typeof Ionicons>['name']
  size?: 'sm' | 'md' | 'lg'
  hasTVPreferredFocus?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}

export function TVButton({
  label,
  onPress,
  variant = 'secondary',
  icon,
  size = 'md',
  hasTVPreferredFocus,
  disabled,
  style,
}: TVButtonProps) {
  const styles = useStyles()
  const colors = useColors()
  const primary = variant === 'primary'
  return (
    <FocusableCard
      onPress={onPress}
      hasTVPreferredFocus={hasTVPreferredFocus}
      disabled={disabled}
      accessibilityLabel={label}
      radius={radii.md}
      style={style}
      contentStyle={[
        styles.surface,
        size === 'sm' && styles.surfaceSmall,
        size === 'lg' && styles.surfaceLarge,
        primary ? styles.primary : styles.secondary,
      ]}
    >
      <View style={styles.row}>
        {icon ? (
          <Ionicons name={icon} size={size === 'lg' ? 26 : size === 'sm' ? 16 : 20} color={primary ? colors.onAccent : colors.text} />
        ) : null}
        <Text
          style={[
            styles.label,
            size === 'sm' && styles.labelSmall,
            size === 'lg' && styles.labelLarge,
            primary && styles.labelPrimary,
          ]}
        >
          {label}
        </Text>
      </View>
    </FocusableCard>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    surface: {
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.md,
    },
    surfaceSmall: {
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
    },
    surfaceLarge: {
      paddingHorizontal: spacing.xxl,
      paddingVertical: spacing.lg,
    },
    primary: {
      backgroundColor: colors.accent,
    },
    secondary: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
    },
    label: {
      color: colors.text,
      fontSize: fontSize.md,
      fontWeight: '700',
    },
    labelSmall: {
      fontSize: fontSize.sm,
    },
    labelLarge: {
      fontSize: fontSize.lg,
    },
    labelPrimary: {
      color: colors.onAccent,
    },
  }),
)
