import type { ComponentProps } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { ScreenHeader } from '@/components/ScreenHeader'
import { TVButton } from '@/components/TVButton'
import { fontSize, layout, radii, spacing, themedStyles, useColors } from '@/theme'

interface StubScreenProps {
  eyebrow: string
  title: string
  icon: ComponentProps<typeof Ionicons>['name']
  message: string
}

/** Placeholder for screens that are not built yet; always offers a focus target. */
export function StubScreen({ eyebrow, title, icon, message }: StubScreenProps) {
  const styles = useStyles()
  const colors = useColors()
  return (
    <View style={styles.screen}>
      <ScreenHeader eyebrow={eyebrow} title={title} />
      <View style={styles.panel}>
        <Ionicons name={icon} size={40} color={colors.accent} />
        <Text style={styles.message}>{message}</Text>
        <TVButton label="Back to Home" icon="home" onPress={() => router.replace('/')} hasTVPreferredFocus />
      </View>
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.canvas,
    },
    panel: {
      marginHorizontal: layout.screenPadding,
      marginTop: spacing.lg,
      padding: spacing.xxl,
      gap: spacing.lg,
      alignItems: 'flex-start',
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    message: {
      color: colors.textMuted,
      fontSize: fontSize.md,
      lineHeight: 22,
      maxWidth: 520,
    },
  }),
)
