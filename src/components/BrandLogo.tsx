import { Image } from 'expo-image'
import type { ImageStyle, StyleProp } from 'react-native'
import { radii } from '@/theme'

const SOURCES = {
  /** Square app icon with its own dark tile. */
  icon: require('../../assets/images/icon.png'),
  /** Stacked mark + wordmark on transparency, so it sits on any theme surface. */
  lockup: require('../../assets/images/brand-lockup.png'),
}

interface BrandLogoProps {
  variant: keyof typeof SOURCES
  size: number
  style?: StyleProp<ImageStyle>
}

export function BrandLogo({ variant, size, style }: BrandLogoProps) {
  return (
    <Image
      source={SOURCES[variant]}
      style={[{ width: size, height: size, borderRadius: variant === 'icon' ? radii.md : 0 }, style]}
      contentFit="contain"
      accessibilityLabel="Paizlee Stream"
    />
  )
}
