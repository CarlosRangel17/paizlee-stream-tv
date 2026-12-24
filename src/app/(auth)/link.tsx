import { useCallback, useEffect, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import { BrandLogo } from '@/components/BrandLogo'
import { TVButton } from '@/components/TVButton'
import { PLEX_LINK_URL, isAbortError } from '@/config/plex'
import { useSession } from '@/context/SessionContext'
import { createPin, pollPinForToken } from '@/services/plexAuth'
import { fontSize, radii, spacing, themedStyles, useColors } from '@/theme'
import type { PlexPin } from '@/types/plex'

type LinkState =
  | { status: 'requesting' }
  | { status: 'waiting'; pin: PlexPin }
  | { status: 'error'; message: string }

export default function LinkScreen() {
  const styles = useStyles()
  const colors = useColors()
  const { completeSignIn } = useSession()
  const [state, setState] = useState<LinkState>({ status: 'requesting' })
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => {
    setState({ status: 'requesting' })
    setAttempt((n) => n + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    void (async () => {
      try {
        // Expired PINs are replaced automatically until the user links or leaves.
        while (!signal.aborted) {
          const pin = await createPin(signal)
          setState({ status: 'waiting', pin })
          const token = await pollPinForToken(pin, signal)
          if (token) {
            await completeSignIn(token)
            return
          }
        }
      } catch (err) {
        if (isAbortError(err)) return
        setState({ status: 'error', message: err instanceof Error ? err.message : 'Could not start linking.' })
      }
    })()

    return () => controller.abort()
  }, [attempt, completeSignIn])

  return (
    <View style={styles.screen}>
      <BrandLogo variant="lockup" size={220} />
      <View style={styles.column}>
        <Text style={styles.eyebrow}>LINK YOUR ACCOUNT</Text>
        <Text style={styles.title}>Sign in with your media server account</Text>

        <View style={styles.steps}>
          <Text style={styles.step}>
            1. On your phone or computer, visit <Text style={styles.url}>{PLEX_LINK_URL}</Text>
          </Text>
          <Text style={styles.step}>2. Enter the code below</Text>
        </View>

        <View style={styles.codeBox}>
          {state.status === 'waiting' ? (
            <>
              <Text style={styles.code} accessibilityLabel={`Code ${state.pin.code.split('').join(' ')}`}>
                {state.pin.code}
              </Text>
              <Countdown expiresAt={state.pin.expiresAt} />
            </>
          ) : state.status === 'requesting' ? (
            <ActivityIndicator size="large" color={colors.accent} />
          ) : (
            <Text style={styles.error}>{state.message}</Text>
          )}
        </View>

        {state.status === 'waiting' ? (
          <View style={styles.polling}>
            <ActivityIndicator size="small" color={colors.textMuted} />
            <Text style={styles.pollingText}>Waiting for you to enter the code…</Text>
          </View>
        ) : null}

        <View style={styles.actions}>
          {state.status === 'error' ? <TVButton label="Try again" icon="refresh" variant="primary" onPress={retry} hasTVPreferredFocus /> : null}
          <TVButton
            label="Back"
            icon="arrow-back"
            onPress={() => router.back()}
            hasTVPreferredFocus={state.status !== 'error'}
          />
        </View>
      </View>
    </View>
  )
}

function Countdown({ expiresAt }: { expiresAt: string }) {
  const styles = useStyles()
  const target = Date.parse(expiresAt)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const remaining = Math.max(0, Math.round((target - now) / 1000))
  const mm = Math.floor(remaining / 60)
  const ss = String(remaining % 60).padStart(2, '0')
  return <Text style={styles.countdown}>Code refreshes in {mm}:{ss}</Text>
}

const useStyles = themedStyles((colors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.canvas,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xxxl,
      paddingHorizontal: spacing.xxxl,
      paddingVertical: spacing.xl,
    },
    column: {
      alignItems: 'center',
      maxWidth: 520,
    },
    eyebrow: {
      color: colors.accent,
      fontSize: fontSize.xs,
      fontWeight: '700',
      letterSpacing: 2,
    },
    title: {
      marginTop: spacing.sm,
      color: colors.text,
      fontSize: fontSize.xxl,
      fontWeight: '800',
      textAlign: 'center',
    },
    steps: {
      marginTop: spacing.xl,
      gap: spacing.sm,
      alignItems: 'center',
    },
    step: {
      color: colors.textMuted,
      fontSize: fontSize.lg,
    },
    url: {
      color: colors.accent,
      fontWeight: '700',
    },
    codeBox: {
      marginTop: spacing.xl,
      minWidth: 360,
      minHeight: 150,
      paddingHorizontal: spacing.xxxl,
      paddingVertical: spacing.xl,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    code: {
      color: colors.text,
      fontSize: 72,
      fontWeight: '900',
      letterSpacing: 18,
      fontVariant: ['tabular-nums'],
    },
    countdown: {
      marginTop: spacing.sm,
      color: colors.textDim,
      fontSize: fontSize.sm,
    },
    error: {
      color: colors.danger,
      fontSize: fontSize.md,
      textAlign: 'center',
    },
    polling: {
      marginTop: spacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    pollingText: {
      color: colors.textMuted,
      fontSize: fontSize.sm,
    },
    actions: {
      marginTop: spacing.xl,
      flexDirection: 'row',
      gap: spacing.lg,
    },
  }),
)
