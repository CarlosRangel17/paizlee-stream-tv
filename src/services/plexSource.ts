import { PlexRequestError, fetchWithTimeout, isAbortError, plexHeaders } from '@/config/plex'
import { filterCatalog } from '@/config/curated'
import {
  ROW_LIMIT,
  byAddedAt,
  displayTitleOf,
  genresByCount,
  hasActor,
  matchesSearch,
  normalizeForSearch,
  uniqueByRatingKey,
} from '@/lib/library'
import { plexSubtitleOptions } from '@/lib/subtitles'
import type { MediaSource, PlaybackState, PlaybackStream } from '@/services/mediaSource'
import type { SavedServer } from '@/services/plexAuth'
import type { LibraryKind } from '@/types/app'
import type { LibraryResponse, LibrarySection, LibrarySectionsResponse, Media, Metadatum } from '@/types/plex'

const PLEX_TYPE_ID: Record<LibraryKind, number> = { movie: 1, show: 2 }

const DIRECT_CONTAINERS = new Set(['mp4', 'm4v', 'mov', 'hls'])
const DIRECT_VIDEO = new Set(['h264', 'hevc', ''])
const DIRECT_AUDIO = new Set(['aac', 'ac3', 'eac3', 'mp3', ''])

const newSessionId = () => `pz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

function playbackSubtitle(item: Metadatum): string {
  if (item.type === 'episode') return `S${item.parentIndex ?? '?'} · E${item.index ?? '?'} — ${item.title}`
  return item.year?.toString() ?? ''
}

function canDirectPlay(media: Media | undefined): boolean {
  if (!media) return false
  const container = (media.container ?? media.Part?.[0]?.container ?? '').toLowerCase()
  const video = (media.videoCodec ?? '').toLowerCase()
  const audio = (media.audioCodec ?? '').toLowerCase()
  if (container === 'mkv' && DIRECT_VIDEO.has(video) && DIRECT_AUDIO.has(audio)) return true
  return DIRECT_CONTAINERS.has(container) && DIRECT_VIDEO.has(video) && DIRECT_AUDIO.has(audio)
}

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

  /** Optional server features: a failure means "nothing to show", but cancellation still propagates. */
  async function optional<T>(request: Promise<T>, fallback: T, signal?: AbortSignal): Promise<T> {
    try {
      return await request
    } catch (err) {
      if (signal?.aborted) throw err
      return fallback
    }
  }

  /** Maps server results back onto the loaded library (episodes count as their show). */
  async function toLibraryItems(kind: LibraryKind, results: Metadatum[], signal?: AbortSignal): Promise<Metadatum[]> {
    const byKey = new Map((await loadLibrary(kind, signal)).map((m) => [m.ratingKey, m]))
    const keys = results.map((m) => (m.type === 'episode' ? (m.grandparentRatingKey ?? m.ratingKey) : m.ratingKey))
    return uniqueByRatingKey(keys.flatMap((key) => byKey.get(key) ?? []))
  }

  const metadataAt = (path: string, signal?: AbortSignal, params?: Record<string, string | number>) =>
    get<LibraryResponse>(path, { params, signal }).then((data) => data.MediaContainer.Metadata ?? [])

  return {
    kind: 'plex',
    id: server.clientIdentifier,
    label: server.name,

    async listCollections(kind, signal) {
      const matching = (await sections(signal)).filter((s) => s.type === kind)
      const [collections, playlists] = await Promise.all([
        Promise.all(matching.map((s) => optional(metadataAt(`/library/sections/${s.key}/collections`, signal), [], signal))),
        optional(metadataAt('/playlists', signal, { playlistType: 'video' }), [], signal),
      ])
      return [
        ...collections.flat().map((c) => ({ id: c.ratingKey, title: c.title, playlist: false })),
        ...playlists.map((p) => ({ id: p.ratingKey, title: p.title, playlist: true })),
      ]
    },

    async getCollectionItems(kind, collection, signal) {
      const path = collection.playlist
        ? `/playlists/${collection.id}/items`
        : `/library/collections/${collection.id}/children`
      return toLibraryItems(kind, await optional(metadataAt(path, signal), [], signal), signal)
    },

    async getActorItems(kind, name, signal) {
      // Section listings only carry each title's first few roles, so ask the server to filter by actor.
      const filtered = await acrossSections(kind, signal, async (section) => {
        const type = PLEX_TYPE_ID[kind]
        const directory = await optional(
          get<{ MediaContainer: { Directory?: { key: string; title: string }[] } }>(
            `/library/sections/${section.key}/actor`,
            { params: { type }, signal },
          ).then((data) => data.MediaContainer.Directory ?? []),
          [],
          signal,
        )
        const actor = directory.find((entry) => entry.title.toLowerCase() === name.trim().toLowerCase())
        if (!actor) return []
        return optional(metadataAt(`/library/sections/${section.key}/all`, signal, { type, actor: actor.key }), [], signal)
      })
      const listed = (await loadLibrary(kind, signal)).filter((m) => hasActor(m, name.trim()))
      return toLibraryItems(kind, [...filtered, ...listed], signal)
    },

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

    async getPlaybackStream(ratingKey, signal, { burnSubtitleId, startOffsetMs } = {}) {
      const playable = await resolvePlayable(ratingKey, signal)
      const media = playable.Media?.[0]
      const part = media?.Part?.[0]
      const identity = {
        'X-Plex-Token': server.accessToken,
        'X-Plex-Client-Identifier': clientIdentifier,
      }
      const directPlayable = canDirectPlay(media) && Boolean(part?.key)
      const base = {
        title: displayTitleOf(playable),
        subtitle: playbackSubtitle(playable),
        startOffsetMs: startOffsetMs ?? playable.viewOffset ?? 0,
        durationMs: playable.duration ?? media?.duration ?? 0,
        headers: plexHeaders(clientIdentifier, server.accessToken),
        ratingKey: playable.ratingKey,
        subtitles: plexSubtitleOptions(part?.Stream, (key) => buildUrl(key, { encoding: 'utf-8', ...identity })),
        directPlayable,
      }

      if (directPlayable && part && burnSubtitleId === undefined) {
        return { ...base, url: buildUrl(part.key, identity) } satisfies PlaybackStream
      }

      // Burn-in applies to whichever subtitle is selected on the part.
      if (burnSubtitleId !== undefined && part) {
        await selectSubtitle(part.id, burnSubtitleId, signal)
      }

      const session = newSessionId()
      return {
        ...base,
        url: buildUrl('/video/:/transcode/universal/start.m3u8', {
          path: `/library/metadata/${playable.ratingKey}`,
          mediaIndex: 0,
          partIndex: 0,
          protocol: 'hls',
          fastSeek: 1,
          directPlay: 0,
          directStream: 1,
          // "none" keeps the server from burning in its own pick underneath ours.
          subtitles: burnSubtitleId === undefined ? 'none' : 'burn',
          session,
          ...identity,
          'X-Plex-Platform': 'Android',
          'X-Plex-Device': 'Android TV',
        }),
        burnedSubtitleId: burnSubtitleId,
        transcodeSession: session,
      } satisfies PlaybackStream
    },

    releaseStream({ transcodeSession }) {
      if (!transcodeSession) return
      void fetchWithTimeout(
        buildUrl('/video/:/transcode/universal/stop', { session: transcodeSession }),
        { headers },
      ).catch(() => {
        // The server reaps idle sessions on its own.
      })
    },

    async reportProgress(ratingKey, state: PlaybackState, timeMs, durationMs) {
      try {
        await fetchWithTimeout(
          buildUrl('/:/timeline', {
            ratingKey,
            key: `/library/metadata/${ratingKey}`,
            identifier: 'com.plexapp.plugins.library',
            state,
            time: Math.max(0, Math.round(timeMs)),
            duration: Math.max(0, Math.round(durationMs)),
            'X-Plex-Token': server.accessToken,
            'X-Plex-Client-Identifier': clientIdentifier,
          }),
          { headers: plexHeaders(clientIdentifier, server.accessToken) },
        )
      } catch {
        // Timeline updates are best-effort; playback should keep going if the server blips.
      }
    },
  }

  async function selectSubtitle(partId: number, streamId: number, signal?: AbortSignal) {
    const res = await fetchWithTimeout(buildUrl(`/library/parts/${partId}`, { subtitleStreamID: streamId, allParts: 1 }), {
      method: 'PUT',
      headers,
      signal,
    })
    if (!res.ok) throw new PlexRequestError(`${server.name} could not switch subtitles (${res.status}).`, res.status)
  }

  async function resolvePlayable(ratingKey: string, signal?: AbortSignal): Promise<Metadatum> {
    const item = await get<LibraryResponse>(`/library/metadata/${ratingKey}`, { signal }).then(
      (data) => data.MediaContainer.Metadata?.[0],
    )
    if (!item) throw new PlexRequestError('This title is no longer available.', 404)
    if (item.type === 'movie' || item.type === 'episode') return item
    if (item.type === 'show' || item.type === 'season') {
      const children = await get<LibraryResponse>(`/library/metadata/${ratingKey}/children`, { signal }).then(
        (data) => data.MediaContainer.Metadata ?? [],
      )
      const episode = children.find((child) => child.type === 'episode')
      if (episode) {
        const detailed = await get<LibraryResponse>(`/library/metadata/${episode.ratingKey}`, { signal }).then(
          (data) => data.MediaContainer.Metadata?.[0],
        )
        return detailed ?? episode
      }
      const season = children.find((child) => child.type === 'season')
      if (season) return resolvePlayable(season.ratingKey, signal)
      const leaves = await get<LibraryResponse>(`/library/metadata/${ratingKey}/allLeaves`, { signal }).then(
        (data) => data.MediaContainer.Metadata ?? [],
      )
      // Leaf listings omit the stream details needed for subtitles.
      if (leaves[0]) return resolvePlayable(leaves[0].ratingKey, signal)
    }
    throw new PlexRequestError('This title cannot be played.', null)
  }
}
