import { useCallback, useState, type ReactNode } from 'react'
import { Animated, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { colors, focus, radii } from '@/theme'

export interface FocusableCardProps {
  children: ReactNode | ((state: { focused: boolean }) => ReactNode)
  onPress?: () => void
  onFocus?: () => void
  onBlur?: () => void
  hasTVPreferredFocus?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  /** Applied to the inner surface (background, padding); the ring wraps it. */
  contentStyle?: StyleProp<ViewStyle>
  radius?: number
  accessibilityLabel?: string
}

/**
 * The 10-foot focus primitive: on D-pad focus it springs to 1.05x and shows a 4px gold ring.
 * The ring is always laid out (transparent when idle) so focus never shifts neighbouring items.
 */
export function FocusableCard({
  children,
  onPress,
  onFocus,
  onBlur,
  hasTVPreferredFocus,
  disabled,
  style,
  contentStyle,
  radius = radii.md,
  accessibilityLabel,
}: FocusableCardProps) {
  const [focused, setFocused] = useState(false)
  const [scale] = useState(() => new Animated.Value(1))

  const animateTo = useCallback(
    (value: number) => {
      Animated.spring(scale, {
        toValue: value,
        useNativeDriver: true,
        friction: 7,
        tension: 140,
      }).start()
    },
    [scale],
  )

  const handleFocus = useCallback(() => {
    setFocused(true)
    animateTo(focus.scale)
    onFocus?.()
  }, [animateTo, onFocus])

  const handleBlur = useCallback(() => {
    setFocused(false)
    animateTo(1)
    onBlur?.()
  }, [animateTo, onBlur])

  return (
    <Pressable
      onPress={onPress}
      onFocus={handleFocus}
      onBlur={handleBlur}
      hasTVPreferredFocus={hasTVPreferredFocus}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.pressable, focused && styles.raised, style]}
    >
      <Animated.View
        style={[
          styles.ring,
          { borderRadius: radius + focus.ringWidth, transform: [{ scale }] },
          focused && styles.ringFocused,
          disabled && styles.disabled,
        ]}
      >
        <View style={[styles.surface, { borderRadius: radius }, contentStyle]}>
          {typeof children === 'function' ? children({ focused }) : children}
        </View>
      </Animated.View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  pressable: {
    zIndex: 0,
  },
  raised: {
    zIndex: 10,
  },
  ring: {
    borderWidth: focus.ringWidth,
    borderColor: 'transparent',
  },
  ringFocused: {
    borderColor: focus.ringColor,
    shadowColor: colors.gold,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
    elevation: 12,
  },
  surface: {
    overflow: 'hidden',
    backgroundColor: colors.card,
  },
  disabled: {
    opacity: 0.4,
  },
})
