import { PlexRequestError, fetchWithTimeout, isAbortError, plexHeaders } from '@/config/plex'
import { filterCatalog } from '@/config/curated'
import { ROW_LIMIT, byAddedAt, genresByCount, matchesSearch, normalizeForSearch, uniqueByRatingKey } from '@/lib/library'
import type { MediaSource } from '@/services/mediaSource'
import type { SavedServer } from '@/services/plexAuth'
import type { LibraryKind } from '@/types/app'
import type { LibraryResponse, LibrarySection, LibrarySectionsResponse, Metadatum } from '@/types/plex'

const PLEX_TYPE_ID: Record<LibraryKind, number> = { movie: 1, show: 2 }

interface SearchHub {
  type?: string
  Metadata?: Metadatum[]
}

interface SearchResponse {
  MediaContainer: {
    Metadata?: Metadatum[]
    Hub?: SearchHub[]
  }
}

export function createPlexSource(server: SavedServer, clientIdentifier: string): MediaSource {
  const headers = plexHeaders(clientIdentifier, server.accessToken)
  let sectionsPromise: Promise<LibrarySection[]> | null = null
  const libraryCache: Partial<Record<LibraryKind, Promise<Metadatum[]>>> = {}

  const buildUrl = (path: string, params: Record<string, string | number> = {}) => {
    const query = Object.entries(params)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&')
    return `${server.uri}${path}${query ? `?${query}` : ''}`
  }

  async function get<T>(
    path: string,
    { params, signal, size }: { params?: Record<string, string | number>; signal?: AbortSignal; size?: number } = {},
  ): Promise<T> {
    const pageHeaders: Record<string, string> = size
      ? { 'X-Plex-Container-Start': '0', 'X-Plex-Container-Size': String(size) }
      : {}
    let res: Response
    try {
      res = await fetchWithTimeout(buildUrl(path, params), { headers: { ...headers, ...pageHeaders }, signal })
    } catch (err) {
      if (isAbortError(err) && signal?.aborted) throw err
      throw new PlexRequestError(
        `Could not reach ${server.name}. Make sure the server is on and reachable from this device.`,
        null,
      )
    }
    if (!res.ok) {
      const hint = res.status === 401 ? ' — access was rejected. Try signing in again.' : ''
      throw new PlexRequestError(`${server.name} responded ${res.status}${hint}`, res.status)
    }
    return (await res.json()) as T
  }

  const sections = (signal?: AbortSignal) => {
    sectionsPromise ??= get<LibrarySectionsResponse>('/library/sections', { signal })
      .then((data) => data.MediaContainer.Directory ?? [])
      .catch((err: unknown) => {
        sectionsPromise = null
        throw err
      })
    return sectionsPromise
  }

  /** Runs a per-section query across every section of the kind and merges the results. */
  async function acrossSections(
    kind: LibraryKind,
    signal: AbortSignal | undefined,
    query: (section: LibrarySection) => Promise<Metadatum[]>,
  ): Promise<Metadatum[]> {
    const matching = (await sections(signal)).filter((s) => s.type === kind)
    const results = await Promise.all(matching.map(query))
    return results.flat()
  }

  async function loadLibrary(kind: LibraryKind, signal?: AbortSignal): Promise<Metadatum[]> {
    libraryCache[kind] ??= acrossSections(kind, undefined, async (section) => {
      const data = await get<LibraryResponse>(`/library/sections/${section.key}/all`, {
        params: { type: PLEX_TYPE_ID[kind] },
      })
      return data.MediaContainer.Metadata ?? []
    }).catch((err: unknown) => {
      delete libraryCache[kind]
      throw err
    })
    if (signal?.aborted) {
      const err = new Error('Aborted')
      err.name = 'AbortError'
      throw err
    }
    return libraryCache[kind]!
  }

  function metadataFromSearch(data: SearchResponse): Metadatum[] {
    const direct = data.MediaContainer.Metadata ?? []
    const fromHubs = (data.MediaContainer.Hub ?? []).flatMap((hub) => hub.Metadata ?? [])
    return uniqueByRatingKey([...direct, ...fromHubs]).filter((m) => m.type === 'movie' || m.type === 'show')
  }

  return {
    kind: 'plex',
    label: server.name,

    async getContinueWatching(signal) {
      const data = await get<LibraryResponse>('/library/onDeck', { signal, size: ROW_LIMIT })
      return data.MediaContainer.Metadata ?? []
    },

    async getRecentlyAdded(kind, signal) {
      const items = await acrossSections(kind, signal, async (section) => {
        const data = await get<LibraryResponse>(`/library/sections/${section.key}/all`, {
          params: { type: PLEX_TYPE_ID[kind], sort: 'addedAt:desc' },
          signal,
          size: ROW_LIMIT,
        })
        return data.MediaContainer.Metadata ?? []
      })
      return items.sort(byAddedAt).slice(0, ROW_LIMIT)
    },

    async getLibrary(kind, signal) {
      return loadLibrary(kind, signal)
    },

    async getCatalog(kind, filterId = 'all', signal) {
      return filterCatalog(await loadLibrary(kind, signal), filterId)
    },

    async getGenres(kind, signal) {
      return genresByCount(await loadLibrary(kind, signal)).map(({ genre }) => genre)
    },

    async getMetadata(ratingKey, signal) {
      const data = await get<LibraryResponse>(`/library/metadata/${ratingKey}`, { signal })
      return data.MediaContainer.Metadata?.[0]
    },

    async getChildren(ratingKey, signal) {
      const data = await get<LibraryResponse>(`/library/metadata/${ratingKey}/children`, { signal })
      const children = data.MediaContainer.Metadata ?? []
      if (children.length) return children
      const leaves = await get<LibraryResponse>(`/library/metadata/${ratingKey}/allLeaves`, { signal })
      return leaves.MediaContainer.Metadata ?? []
    },

    async search(query, signal) {
      const q = normalizeForSearch(query)
      if (!q) return []
      const [movies, shows, hub] = await Promise.all([
        loadLibrary('movie', signal),
        loadLibrary('show', signal),
        get<SearchResponse>('/hubs/search', { params: { query: q }, signal, size: ROW_LIMIT }).catch((err: unknown) => {
          if (isAbortError(err) && signal?.aborted) throw err
          return get<SearchResponse>('/search', { params: { query: q }, signal, size: ROW_LIMIT })
        }),
      ])
      const local = [...movies, ...shows].filter((m) => matchesSearch(m, q))
      return uniqueByRatingKey([...local, ...metadataFromSearch(hub)])
    },

    imageSource(path, width, height) {
      if (!path) return undefined
      return {
        uri: buildUrl('/photo/:/transcode', {
          width,
          height,
          minSize: 1,
          upscale: 1,
          url: path,
          'X-Plex-Token': server.accessToken,
        }),
      }
    },

    streamUrl(item) {
      const partKey = item.Media?.[0]?.Part?.[0]?.key
      return partKey ? buildUrl(partKey, { 'X-Plex-Token': server.accessToken }) : undefined
    },
  }
}
