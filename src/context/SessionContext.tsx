import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createDemoSource } from '@/services/demoSource'
import type { MediaSource } from '@/services/mediaSource'
import {
  clearSession,
  getClientIdentifier,
  loadSession,
  revalidateServer,
  saveSession,
  type SavedServer,
  type Session,
} from '@/services/plexAuth'
import { createPlexSource } from '@/services/plexSource'
import {
  DEFAULT_PROFILES,
  createProfile,
  loadActiveProfileId,
  loadProfiles,
  saveActiveProfileId,
  saveProfiles,
  type HouseholdProfile,
} from '@/services/profiles'

export type SessionStatus = 'loading' | 'signedOut' | 'selectingServer' | 'ready'

interface SessionValue {
  status: SessionStatus
  session: Session | null
  source: MediaSource | null
  /** Plex account token while signed in with Plex, used for server discovery. */
  userToken: string | null
  server: SavedServer | null
  profiles: HouseholdProfile[]
  activeProfile: HouseholdProfile
  startDemo: () => Promise<void>
  completeSignIn: (userToken: string) => Promise<void>
  selectServer: (server: SavedServer) => Promise<void>
  switchServer: () => Promise<void>
  signOut: () => Promise<void>
  setActiveProfile: (id: string) => Promise<void>
  addProfile: (name: string, color: string) => Promise<HouseholdProfile>
}

const SessionContext = createContext<SessionValue | null>(null)

function statusOf(session: Session | null): Exclude<SessionStatus, 'loading'> {
  if (!session) return 'signedOut'
  if (session.mode === 'demo') return 'ready'
  return session.server ? 'ready' : 'selectingServer'
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [clientId, setClientId] = useState<string | null>(null)
  const [profiles, setProfiles] = useState<HouseholdProfile[]>(DEFAULT_PROFILES)
  const [activeProfileId, setActiveProfileId] = useState(DEFAULT_PROFILES[0].id)
  // Mirrors `session` so the action callbacks below can stay referentially stable.
  const sessionRef = useRef<Session | null>(null)
  const profilesRef = useRef<HouseholdProfile[]>(DEFAULT_PROFILES)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [id, saved, storedProfiles, storedActive] = await Promise.all([
        getClientIdentifier(),
        loadSession(),
        loadProfiles(),
        loadActiveProfileId(),
      ])
      let restored = saved
      if (saved?.mode === 'plex' && saved.server) {
        try {
          const server = await revalidateServer(saved.server, saved.userToken)
          restored = { ...saved, server }
          if (server !== saved.server) await saveSession(restored)
        } catch {
          // plex.tv unreachable: keep the saved server and let library requests report the error.
        }
      }
      const nextProfiles = storedProfiles.length ? storedProfiles : DEFAULT_PROFILES
      if (!storedProfiles.length) await saveProfiles(nextProfiles)
      const nextActive = nextProfiles.some((p) => p.id === storedActive) ? storedActive! : nextProfiles[0].id
      if (storedActive !== nextActive) await saveActiveProfileId(nextActive)
      if (cancelled) return
      sessionRef.current = restored
      profilesRef.current = nextProfiles
      setClientId(id)
      setSession(restored)
      setProfiles(nextProfiles)
      setActiveProfileId(nextActive)
      setLoaded(true)
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const update = useCallback(async (next: Session | null) => {
    sessionRef.current = next
    setSession(next)
    if (next) await saveSession(next)
    else await clearSession()
  }, [])

  const startDemo = useCallback(() => update({ mode: 'demo' }), [update])
  const completeSignIn = useCallback((userToken: string) => update({ mode: 'plex', userToken, server: null }), [update])

  const selectServer = useCallback(
    async (server: SavedServer) => {
      const current = sessionRef.current
      if (current?.mode === 'plex') await update({ ...current, server })
    },
    [update],
  )

  const switchServer = useCallback(async () => {
    const current = sessionRef.current
    if (current?.mode === 'plex') await update({ ...current, server: null })
  }, [update])

  const signOut = useCallback(() => update(null), [update])

  const setActiveProfile = useCallback(async (id: string) => {
    if (!profilesRef.current.some((profile) => profile.id === id)) return
    setActiveProfileId(id)
    await saveActiveProfileId(id)
  }, [])

  const addProfile = useCallback(async (name: string, color: string) => {
    const profile = createProfile(name, color, profilesRef.current.length)
    const next = [...profilesRef.current, profile]
    profilesRef.current = next
    setProfiles(next)
    await saveProfiles(next)
    setActiveProfileId(profile.id)
    await saveActiveProfileId(profile.id)
    return profile
  }, [])

  const server = session?.mode === 'plex' ? session.server : null
  const activeProfile = profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0] ?? DEFAULT_PROFILES[0]

  const source = useMemo<MediaSource | null>(() => {
    if (session?.mode === 'demo') return createDemoSource(activeProfile.id)
    if (server && clientId) return createPlexSource(server, clientId)
    return null
  }, [session?.mode, server, clientId, activeProfile.id])

  const value = useMemo<SessionValue>(
    () => ({
      status: loaded ? statusOf(session) : 'loading',
      session,
      source,
      userToken: session?.mode === 'plex' ? session.userToken : null,
      server,
      profiles,
      activeProfile,
      startDemo,
      completeSignIn,
      selectServer,
      switchServer,
      signOut,
      setActiveProfile,
      addProfile,
    }),
    [
      loaded,
      session,
      source,
      server,
      profiles,
      activeProfile,
      startDemo,
      completeSignIn,
      selectServer,
      switchServer,
      signOut,
      setActiveProfile,
      addProfile,
    ],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>')
  return ctx
}

/** The active library source; only valid inside the signed-in shell. */
export function useMediaSource(): MediaSource {
  const { source } = useSession()
  if (!source) throw new Error('useMediaSource requires a ready session')
  return source
}
