import AsyncStorage from '@react-native-async-storage/async-storage'

export const STORAGE_KEYS = {
  clientId: 'paizlee.clientId.v1',
  session: 'paizlee.session.v1',
  recentSearches: 'paizlee.recentSearches.v1',
  profiles: 'paizlee.profiles.v1',
  activeProfile: 'paizlee.activeProfile.v1',
  theme: 'paizlee.theme.v1',
} as const

/** Curated shelves are stored per server and per library kind. */
export const shelvesKey = (serverId: string, kind: string) => `paizlee.shelves.v1.${serverId}.${kind}`

export const demoProgressKey = (profileId: string) => `paizlee.demoProgress.v1.${profileId}`

export async function readJson<T>(key: string, guard: (v: unknown) => v is T): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return guard(parsed) ? parsed : null
  } catch {
    return null
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value))
}

export async function removeKey(key: string): Promise<void> {
  await AsyncStorage.removeItem(key)
}

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
