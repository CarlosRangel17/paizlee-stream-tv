import { StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { BrandLogo } from '@/components/BrandLogo'
import { TVButton } from '@/components/TVButton'
import { useSession } from '@/context/SessionContext'
import { fontSize, radii, spacing, themedStyles } from '@/theme'

export default function WelcomeScreen() {
  const styles = useStyles()
  const { startDemo } = useSession()

  return (
    <View style={styles.screen}>
      <View style={styles.glow} />
      <View style={styles.content}>
        <BrandLogo variant="lockup" size={180} />
        <Text style={styles.tagline}>Your media server, on the big screen.</Text>

        <View style={styles.actions}>
          <TVButton
            label="Launch Demo Mode (No Account Required)"
            icon="play-circle"
            variant="primary"
            size="lg"
            hasTVPreferredFocus
            onPress={() => void startDemo()}
          />
          <TVButton label="Sign in with your media server" icon="link" size="lg" onPress={() => router.push('/link')} />
        </View>

        <Text style={styles.hint}>
          Demo Mode plays a built-in library of public-domain and Creative Commons films, so you can explore every
          screen without a server.
        </Text>
      </View>

      <Text style={styles.disclaimer}>
        Paizlee Stream is an independent Bring-Your-Own-Server media player and is not affiliated with or endorsed by
        Plex Inc.
      </Text>
    </View>
  )
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.canvas,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xxxl,
      paddingVertical: spacing.xl,
    },
    glow: {
      position: 'absolute',
      width: 520,
      height: 520,
      borderRadius: 260,
      backgroundColor: colors.border,
      opacity: 0.35,
      top: -180,
      right: -120,
    },
    content: {
      alignItems: 'center',
      maxWidth: 640,
    },
    tagline: {
      marginTop: spacing.sm,
      color: colors.textMuted,
      fontSize: fontSize.lg,
    },
    actions: {
      marginTop: spacing.xl,
      gap: spacing.lg,
      alignItems: 'stretch',
      minWidth: 460,
    },
    hint: {
      marginTop: spacing.md,
      color: colors.textDim,
      fontSize: fontSize.sm,
      textAlign: 'center',
      lineHeight: 20,
      padding: spacing.md,
      borderRadius: radii.md,
    },
    disclaimer: {
      position: 'absolute',
      bottom: spacing.xl,
      left: spacing.xxxl,
      right: spacing.xxxl,
      color: colors.textMuted,
      fontSize: fontSize.xs,
      textAlign: 'center',
      opacity: 0.8,
    },
  }),
)
