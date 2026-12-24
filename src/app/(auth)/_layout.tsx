import { Stack } from 'expo-router'
import { useColors } from '@/theme'

export const unstable_settings = {
  initialRouteName: 'welcome',
}

export default function AuthLayout() {
  const colors = useColors()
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
