import type { ImageSource } from 'expo-image'
import type { LibraryKind } from '@/types/app'
import type { Metadatum } from '@/types/plex'

/** Everything screens need from a library, so they never branch on Plex vs. Demo Mode. */
export interface MediaSource {
  readonly kind: 'plex' | 'demo'
  /** Server name, or "Demo Library". */
  readonly label: string
  getContinueWatching(signal?: AbortSignal): Promise<Metadatum[]>
  getRecentlyAdded(kind: LibraryKind, signal?: AbortSignal): Promise<Metadatum[]>
  getLibrary(kind: LibraryKind, signal?: AbortSignal): Promise<Metadatum[]>
  getMetadata(ratingKey: string, signal?: AbortSignal): Promise<Metadatum | undefined>
  search(query: string, signal?: AbortSignal): Promise<Metadatum[]>
  imageSource(path: string | undefined, width: number, height: number): ImageSource | undefined
  streamUrl(item: Metadatum): string | undefined
}
