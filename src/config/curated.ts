import { byScore, byTitle, hasActor, hasGenre } from '@/lib/library'
import type { Metadatum } from '@/types/plex'

/**
 * Curated Horror / Comedy collections, ported from the web prototype.
 * Rows are rules over the live library rather than hard-coded title lists.
 */
interface CuratedRowRule {
  id: string
  title: string
  match: (m: Metadatum) => boolean
  sort?: (a: Metadatum, b: Metadatum) => number
}

export interface CuratedCategory {
  id: 'horror' | 'comedy'
  label: string
  rows: CuratedRowRule[]
}

const summaryMatches = (pattern: RegExp) => (m: Metadatum) => pattern.test(`${m.title} ${m.tagline ?? ''} ${m.summary}`)

const JUMP_SCARE =
  /\b(haunt\w*|possess\w*|demon\w*|ghost\w*|spirit\w*|paranormal|poltergeist|curse\w*|entity|exorcis\w*|apparition)\b/i
const GORE =
  /\b(slash\w*|massacre|blood\w*|butcher\w*|chainsaw|cannibal\w*|tortur\w*|dismember\w*|zombie\w*|carnage|maniac|serial killer|killing spree|gore)\b/i
const MATURE_RATINGS = new Set(['R', 'NC-17', 'Not Rated', 'Unrated', 'TV-MA'])

export const isHorror = (m: Metadatum) => hasGenre(m, 'Horror')
export const isComedy = (m: Metadatum) => hasGenre(m, 'Comedy')

export const CURATED_CATEGORIES: CuratedCategory[] = [
  {
    id: 'horror',
    label: 'Horror',
    rows: [
      { id: 'top-picks', title: 'Top Picks', match: isHorror, sort: byScore },
      { id: 'jump-scares', title: 'Jump Scares', match: (m) => isHorror(m) && summaryMatches(JUMP_SCARE)(m) },
      {
        id: 'gorey',
        title: 'Gorey',
        match: (m) => isHorror(m) && MATURE_RATINGS.has(m.contentRating ?? '') && summaryMatches(GORE)(m),
      },
      { id: 'classic-scares', title: 'Classic Scares', match: (m) => isHorror(m) && (m.year ?? 9999) < 1990, sort: byScore },
      { id: 'thrillers', title: 'Thrillers', match: (m) => hasGenre(m, 'Thriller'), sort: byScore },
    ],
  },
  {
    id: 'comedy',
    label: 'Comedy',
    rows: [
      { id: 'top-picks', title: 'Top Picks', match: isComedy, sort: byScore },
      {
        id: 'pee-your-pants',
        title: 'Pee Your Pants',
        match: (m) =>
          isComedy(m) &&
          !hasGenre(m, 'Drama') &&
          !hasGenre(m, 'Romance') &&
          (m.contentRating === 'R' || m.contentRating === 'PG-13'),
        sort: byScore,
      },
      { id: 'will-ferrell', title: 'Will Ferrell', match: (m) => hasActor(m, 'Will Ferrell'), sort: byScore },
      { id: 'jim-carrey', title: 'Jim Carrey', match: (m) => hasActor(m, 'Jim Carrey'), sort: byScore },
    ],
  },
]

export const CURATED_PILL_IDS = new Set(CURATED_CATEGORIES.map((c) => c.id))

/** Catalog pill match: Horror/Comedy use the curated genre rules; other pills are plain genres. */
export function matchesCatalogFilter(m: Metadatum, filterId: string): boolean {
  if (filterId === 'all') return true
  if (filterId === 'horror') return isHorror(m)
  if (filterId === 'comedy') return isComedy(m)
  const genre = filterId.startsWith('genre:') ? filterId.slice('genre:'.length) : filterId
  return hasGenre(m, genre)
}

export function filterCatalog(items: Metadatum[], filterId: string): Metadatum[] {
  return items.filter((m) => matchesCatalogFilter(m, filterId)).sort(byTitle)
}
