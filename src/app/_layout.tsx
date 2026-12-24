import { useEffect } from 'react'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { SessionProvider, useSession } from '@/context/SessionContext'
import { ThemeProvider, useThemeControls } from '@/theme'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  return (
    <ThemeProvider>
      <SessionProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </SessionProvider>
    </ThemeProvider>
  )
}

function RootNavigator() {
  const { status } = useSession()
  const { theme, ready: themeReady } = useThemeControls()

  useEffect(() => {
    // Hold the splash until the saved theme is known, so the default never flashes first.
    if (status !== 'loading' && themeReady) void SplashScreen.hideAsync()
  }, [status, themeReady])

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: theme.colors.canvas },
      }}
    >
      <Stack.Protected guard={status === 'ready'}>
        <Stack.Screen name="(main)" />
        <Stack.Screen name="player/[ratingKey]" options={{ animation: 'fade' }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'selectingServer'}>
        <Stack.Screen name="servers" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut' || status === 'loading'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  )
}
