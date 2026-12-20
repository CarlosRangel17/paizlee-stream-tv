import { Stack } from 'expo-router'
import { colors } from '@/theme'

export const unstable_settings = {
  initialRouteName: 'welcome',
}

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Stack.Screen name="welcome" />
      <Stack.Screen name="link" />
    </Stack>
  )
}
