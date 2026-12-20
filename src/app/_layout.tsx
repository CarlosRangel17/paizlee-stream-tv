import { useEffect } from 'react'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { SessionProvider, useSession } from '@/context/SessionContext'
import { colors } from '@/theme'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  return (
    <SessionProvider>
      <StatusBar style="light" />
      <RootNavigator />
    </SessionProvider>
  )
}

function RootNavigator() {
  const { status } = useSession()

  useEffect(() => {
    if (status !== 'loading') void SplashScreen.hideAsync()
  }, [status])

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: colors.canvas },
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
