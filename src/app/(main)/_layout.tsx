import { useEffect } from 'react'
import { BackHandler, StyleSheet, TVFocusGuideView, View } from 'react-native'
import { Stack, router, usePathname } from 'expo-router'
import { LeftNavRail } from '@/components/LeftNavRail'
import { LibraryProvider } from '@/context/LibraryContext'
import { colors } from '@/theme'

const TOP_LEVEL = new Set(['/search', '/movies', '/shows', '/profiles'])

export const unstable_settings = {
  initialRouteName: 'index',
}

export default function MainLayout() {
  const pathname = usePathname()

  // Back from a rail destination returns Home; Back on Home exits; Back on Detail pops.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!TOP_LEVEL.has(pathname)) return false
      router.replace('/')
      return true
    })
    return () => sub.remove()
  }, [pathname])

  return (
    <LibraryProvider>
      <View style={styles.shell}>
        <LeftNavRail />
        <TVFocusGuideView autoFocus style={styles.content}>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'none',
              contentStyle: { backgroundColor: colors.canvas },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="search" />
            <Stack.Screen name="movies" />
            <Stack.Screen name="shows" />
            <Stack.Screen name="profiles" />
            <Stack.Screen name="detail/[ratingKey]" />
          </Stack>
        </TVFocusGuideView>
      </View>
    </LibraryProvider>
  )
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: colors.canvas,
  },
  content: {
    flex: 1,
  },
})
