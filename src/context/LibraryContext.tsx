import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFocusEffect } from 'expo-router'
import { isAbortError } from '@/config/plex'
import { useMediaSource } from '@/context/SessionContext'
import type { Metadatum } from '@/types/plex'

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface RowState {
  status: LoadStatus
  items: Metadatum[]
  error: string | null
}

interface LibraryValue {
  continueWatching: RowState
  recentMovies: RowState
  recentShows: RowState
  reload: () => void
}

const initialRow: RowState = { status: 'idle', items: [], error: null }
const loadingRow: RowState = { status: 'loading', items: [], error: null }

const LibraryContext = createContext<LibraryValue | null>(null)

const messageOf = (err: unknown): string => (err instanceof Error ? err.message : 'Unknown error loading the library.')

export function LibraryProvider({ children }: { children: ReactNode }) {
  const source = useMediaSource()
  const [continueWatching, setContinueWatching] = useState<RowState>(initialRow)
  const [recentMovies, setRecentMovies] = useState<RowState>(initialRow)
  const [recentShows, setRecentShows] = useState<RowState>(initialRow)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    const load = (fetchRow: () => Promise<Metadatum[]>, setRow: (row: RowState) => void) => {
      setRow(loadingRow)
      fetchRow()
        .then((items) => {
          if (!signal.aborted) setRow({ status: 'ready', items, error: null })
        })
        .catch((err: unknown) => {
          if (!signal.aborted && !isAbortError(err)) setRow({ status: 'error', items: [], error: messageOf(err) })
        })
    }

    load(() => source.getContinueWatching(signal), setContinueWatching)
    load(() => source.getRecentlyAdded('movie', signal), setRecentMovies)
    load(() => source.getRecentlyAdded('show', signal), setRecentShows)

    return () => controller.abort()
  }, [source, reloadToken])

  const reload = useCallback(() => setReloadToken((n) => n + 1), [])
  const skipFocusReload = useRef(true)

  useFocusEffect(
    useCallback(() => {
      if (skipFocusReload.current) {
        skipFocusReload.current = false
        return
      }
      reload()
    }, [reload]),
  )

  const value = useMemo<LibraryValue>(
    () => ({ continueWatching, recentMovies, recentShows, reload }),
    [continueWatching, recentMovies, recentShows, reload],
  )

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary(): LibraryValue {
  const ctx = useContext(LibraryContext)
  if (!ctx) throw new Error('useLibrary must be used inside <LibraryProvider>')
  return ctx
}
