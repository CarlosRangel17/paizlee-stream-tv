import type { ComponentProps } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { FocusableCard } from '@/components/FocusableCard'
import { colors, fontSize, radii, spacing } from '@/theme'

interface TVButtonProps {
  label: string
  onPress?: () => void
  variant?: 'primary' | 'secondary'
  icon?: ComponentProps<typeof Ionicons>['name']
  size?: 'md' | 'lg'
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
  const primary = variant === 'primary'
  return (
    <FocusableCard
      onPress={onPress}
      hasTVPreferredFocus={hasTVPreferredFocus}
      disabled={disabled}
      accessibilityLabel={label}
      radius={radii.md}
      style={style}
      contentStyle={[styles.surface, size === 'lg' && styles.surfaceLarge, primary ? styles.primary : styles.secondary]}
    >
      <View style={styles.row}>
        {icon ? (
          <Ionicons name={icon} size={size === 'lg' ? 26 : 20} color={primary ? colors.canvas : colors.text} />
        ) : null}
        <Text style={[styles.label, size === 'lg' && styles.labelLarge, primary && styles.labelPrimary]}>{label}</Text>
      </View>
    </FocusableCard>
  )
}

const styles = StyleSheet.create({
  surface: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  surfaceLarge: {
    paddingHorizontal: spacing.xxl,
    paddingVertical: spacing.lg,
  },
  primary: {
    backgroundColor: colors.gold,
  },
  secondary: {
    backgroundColor: colors.card,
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
  labelLarge: {
    fontSize: fontSize.lg,
  },
  labelPrimary: {
    color: colors.canvas,
  },
})
