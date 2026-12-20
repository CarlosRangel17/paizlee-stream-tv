import { DEMO_EPISODES, DEMO_IMAGE_HEADERS, DEMO_MOVIES, DEMO_SHOWS } from '@/data/demoCatalog'
import { byTitle, normalizeForSearch, recentlyAdded, tagsOf } from '@/lib/library'
import type { MediaSource } from '@/services/mediaSource'
import type { LibraryKind } from '@/types/app'
import type { Metadatum } from '@/types/plex'

const ALL = [...DEMO_MOVIES, ...DEMO_SHOWS, ...DEMO_EPISODES]
const BY_KIND: Record<LibraryKind, Metadatum[]> = { movie: DEMO_MOVIES, show: DEMO_SHOWS }

export function createDemoSource(): MediaSource {
  return {
    kind: 'demo',
    label: 'Demo Library',

    async getContinueWatching() {
      return ALL.filter((m) => m.viewOffset).sort((a, b) => (b.lastViewedAt ?? 0) - (a.lastViewedAt ?? 0))
    },

    async getRecentlyAdded(kind) {
      return recentlyAdded(BY_KIND[kind])
    },

    async getLibrary(kind) {
      return [...BY_KIND[kind]].sort(byTitle)
    },

    async getMetadata(ratingKey) {
      return ALL.find((m) => m.ratingKey === ratingKey)
    },

    async search(query) {
      const q = normalizeForSearch(query)
      if (!q) return []
      return [...DEMO_MOVIES, ...DEMO_SHOWS].filter((m) =>
        [m.title, ...tagsOf(m.Role), ...tagsOf(m.Director)].some((s) => normalizeForSearch(s).includes(q)),
      )
    },

    imageSource(path) {
      return path ? { uri: path, headers: DEMO_IMAGE_HEADERS } : undefined
    },

    streamUrl(item) {
      return item.Media?.[0]?.Part?.[0]?.key
    },
  }
}
