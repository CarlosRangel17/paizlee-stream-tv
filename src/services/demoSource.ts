import { filterCatalog } from '@/config/curated'
import { DEMO_EPISODES, DEMO_IMAGE_HEADERS, DEMO_MOVIES, DEMO_SHOWS } from '@/data/demoCatalog'
import { byTitle, genresByCount, matchesSearch, normalizeForSearch, recentlyAdded } from '@/lib/library'
import type { MediaSource } from '@/services/mediaSource'
import type { LibraryKind } from '@/types/app'
import type { Metadatum } from '@/types/plex'

const ALL = [...DEMO_MOVIES, ...DEMO_SHOWS, ...DEMO_EPISODES]
const BY_KIND: Record<LibraryKind, Metadatum[]> = { movie: DEMO_MOVIES, show: DEMO_SHOWS }

const SEASON_PREFIX = 'demo-season:'

function seasonKey(showKey: string, season: number): string {
  return `${SEASON_PREFIX}${showKey}:${season}`
}

function parseSeasonKey(ratingKey: string): { showKey: string; season: number } | null {
  if (!ratingKey.startsWith(SEASON_PREFIX)) return null
  const rest = ratingKey.slice(SEASON_PREFIX.length)
  const split = rest.lastIndexOf(':')
  if (split < 0) return null
  const season = Number(rest.slice(split + 1))
  if (!Number.isFinite(season)) return null
  return { showKey: rest.slice(0, split), season }
}

function seasonsOf(show: Metadatum): Metadatum[] {
  const episodes = DEMO_EPISODES.filter((e) => e.grandparentRatingKey === show.ratingKey)
  const numbers = [...new Set(episodes.map((e) => e.parentIndex ?? 1))].sort((a, b) => a - b)
  return numbers.map((season) => ({
    ratingKey: seasonKey(show.ratingKey, season),
    key: `/library/metadata/${seasonKey(show.ratingKey, season)}`,
    guid: `paizlee-demo://season/${show.ratingKey}/${season}`,
    type: 'season' as const,
    title: `Season ${season}`,
    summary: '',
    addedAt: show.addedAt,
    index: season,
    parentRatingKey: show.ratingKey,
    parentTitle: show.title,
    leafCount: episodes.filter((e) => (e.parentIndex ?? 1) === season).length,
    thumb: show.thumb,
    art: show.art,
  }))
}

function episodesOfSeason(showKey: string, season: number): Metadatum[] {
  return DEMO_EPISODES.filter((e) => e.grandparentRatingKey === showKey && (e.parentIndex ?? 1) === season).sort(
    (a, b) => (a.index ?? 0) - (b.index ?? 0),
  )
}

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

    async getCatalog(kind, filterId = 'all') {
      return filterCatalog(BY_KIND[kind], filterId)
    },

    async getGenres(kind) {
      return genresByCount(BY_KIND[kind]).map(({ genre }) => genre)
    },

    async getMetadata(ratingKey) {
      const parsed = parseSeasonKey(ratingKey)
      if (parsed) {
        const show = DEMO_SHOWS.find((s) => s.ratingKey === parsed.showKey)
        return show ? seasonsOf(show).find((s) => s.ratingKey === ratingKey) : undefined
      }
      return ALL.find((m) => m.ratingKey === ratingKey)
    },

    async getChildren(ratingKey) {
      const show = DEMO_SHOWS.find((s) => s.ratingKey === ratingKey)
      if (show) return seasonsOf(show)
      const parsed = parseSeasonKey(ratingKey)
      if (parsed) return episodesOfSeason(parsed.showKey, parsed.season)
      return []
    },

    async search(query) {
      const q = normalizeForSearch(query)
      if (!q) return []
      return [...DEMO_MOVIES, ...DEMO_SHOWS].filter((m) => matchesSearch(m, q))
    },

    imageSource(path) {
      return path ? { uri: path, headers: DEMO_IMAGE_HEADERS } : undefined
    },

    streamUrl(item) {
      return item.Media?.[0]?.Part?.[0]?.key
    },
  }
}
