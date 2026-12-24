import type { ImageSource } from 'expo-image'
import type { SubtitleOption } from '@/lib/subtitles'
import type { LibraryKind } from '@/types/app'
import type { Metadatum } from '@/types/plex'

export type PlaybackState = 'playing' | 'paused' | 'stopped'

/** Stream the native player needs; screens never assemble Plex or Demo URLs themselves. */
export interface PlaybackStream {
  url: string
  title: string
  subtitle: string
  startOffsetMs: number
  durationMs: number
  headers: Record<string, string>
  /** Playable movie/episode key after resolving a show or season. */
  ratingKey: string
  /** Subtitle tracks known from server metadata (the player may find more). */
  subtitles: SubtitleOption[]
  /** The file itself can play without the server, whatever `url` currently is. */
  directPlayable: boolean
  /** Subtitle the server is drawing into the picture. */
  burnedSubtitleId?: number
  /** Server transcode to stop once this stream is no longer in use. */
  transcodeSession?: string
}

export interface PlaybackOptions {
  /** Transcode with this Plex subtitle stream burned in. */
  burnSubtitleId?: number
  /** Resume here instead of the saved position. */
  startOffsetMs?: number
}

/** A server-side collection or video playlist. */
export interface MediaCollection {
  id: string
  title: string
  playlist: boolean
}

/** Everything screens need from a library, so they never branch on Plex vs. Demo Mode. */
export interface MediaSource {
  readonly kind: 'plex' | 'demo'
  /** Stable id of the server this data comes from, for per-server preferences. */
  readonly id: string
  /** Server name, or "Demo Library". */
  readonly label: string
  listCollections(kind: LibraryKind, signal?: AbortSignal): Promise<MediaCollection[]>
  getCollectionItems(kind: LibraryKind, collection: MediaCollection, signal?: AbortSignal): Promise<Metadatum[]>
  getActorItems(kind: LibraryKind, name: string, signal?: AbortSignal): Promise<Metadatum[]>
  getContinueWatching(signal?: AbortSignal): Promise<Metadatum[]>
  getRecentlyAdded(kind: LibraryKind, signal?: AbortSignal): Promise<Metadatum[]>
  getLibrary(kind: LibraryKind, signal?: AbortSignal): Promise<Metadatum[]>
  /** Full Movies or TV Shows catalog, optionally filtered by All / Horror / Comedy / genre. */
  getCatalog(kind: LibraryKind, filterId?: string, signal?: AbortSignal): Promise<Metadatum[]>
  /** Genre names present in the library, most common first. */
  getGenres(kind: LibraryKind, signal?: AbortSignal): Promise<string[]>
  getMetadata(ratingKey: string, signal?: AbortSignal): Promise<Metadatum | undefined>
  /** Seasons of a show, or episodes of a season. */
  getChildren(ratingKey: string, signal?: AbortSignal): Promise<Metadatum[]>
  search(query: string, signal?: AbortSignal): Promise<Metadatum[]>
  imageSource(path: string | undefined, width: number, height: number): ImageSource | undefined
  streamUrl(item: Metadatum): string | undefined
  /** Resolve a movie, episode, or show into a playable HLS/direct-play stream. */
  getPlaybackStream(ratingKey: string, signal?: AbortSignal, options?: PlaybackOptions): Promise<PlaybackStream>
  /** Free server resources held by a stream. */
  releaseStream(stream: PlaybackStream): void
  /** Persist watch progress on the live server, or in local Demo Mode history. */
  reportProgress(ratingKey: string, state: PlaybackState, timeMs: number, durationMs: number): Promise<void>
}
