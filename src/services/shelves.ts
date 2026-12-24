import { ROW_LIMIT, byScore, byTitle, hasGenre } from '@/lib/library'
import type { MediaCollection, MediaSource } from '@/services/mediaSource'
import { isRecord, readJson, shelvesKey, writeJson } from '@/services/storage'
import type { LibraryKind } from '@/types/app'
import type { Metadatum } from '@/types/plex'

/**
 * Curated shelves shown above a category's grid.
 *
 * Sharing: shelf definitions are saved on this device, per server and library. To curate for
 * everyone on the server, create a Plex collection: one named like a shelf ("Gory" or
 * "Horror: Gory") replaces that shelf's rule, and any other "Horror: <Title>" collection
 * appears as an extra shelf. Guests see those with no setup.
 */

export const SHELF_SOURCE_TYPES = ['collection', 'actor', 'genre', 'title', 'keywords', 'topRated', 'beforeYear'] as const
export type ShelfSourceType = (typeof SHELF_SOURCE_TYPES)[number]

export const SHELF_SOURCE_LABELS: Record<ShelfSourceType, string> = {
  collection: 'Plex collection / playlist',
  actor: 'Actor',
  genre: 'Genre',
  title: 'Title keywords',
  keywords: 'Title & summary keywords',
  topRated: 'Top rated',
  beforeYear: 'Released before year',
}

export interface Shelf {
  id: string
  title: string
  source: {
    type: ShelfSourceType
    /** Collection, actor or genre name; comma-separated keywords; or a year. Unused for `topRated`. */
    value: string
  }
  /** Optional narrowing for rule-based sources; collections are shown exactly as curated. */
  ratings?: string[]
  excludeGenres?: string[]
}

/** Shelves keyed by category pill id (`comedy`, `horror`, `genre:Action`, …). */
export type ShelfConfig = Record<string, Shelf[]>

export interface ResolvedShelf {
  id: string
  title: string
  items: Metadatum[]
}

const MATURE = ['R', 'NC-17', 'Not Rated', 'Unrated', 'TV-MA']

export const DEFAULT_SHELVES: ShelfConfig = {
  comedy: [
    { id: 'comedy-picks', title: "Paizlee's Picks", source: { type: 'topRated', value: '' } },
    {
      id: 'comedy-pee-your-pants',
      title: 'Pee Your Pants',
      source: { type: 'topRated', value: '' },
      ratings: ['R', 'PG-13'],
      excludeGenres: ['Drama', 'Romance'],
    },
    {
      id: 'comedy-slapstick',
      title: 'Slapstick',
      source: {
        type: 'keywords',
        value: 'slapstick, bumbling, hapless, clumsy, mishap, misadventure, goofy, dimwit, naked gun, stooges',
      },
    },
    { id: 'comedy-jim-carrey', title: 'Jim Carrey', source: { type: 'actor', value: 'Jim Carrey' } },
    { id: 'comedy-will-ferrell', title: 'Will Ferrell', source: { type: 'actor', value: 'Will Ferrell' } },
  ],
  horror: [
    { id: 'horror-picks', title: "Paizlee's Horror Picks", source: { type: 'topRated', value: '' } },
    {
      id: 'horror-gory',
      title: 'Gory',
      source: {
        type: 'keywords',
        value:
          'gore, gory, slash, massacre, blood, butcher, chainsaw, cannibal, tortur, dismember, zombie, carnage, maniac, serial killer, killing spree',
      },
      ratings: MATURE,
    },
    {
      id: 'horror-freddy',
      title: 'Freddy Krueger',
      source: {
        type: 'keywords',
        value: "freddy krueger, nightmare on elm street, freddy vs, freddy's dead, new nightmare",
      },
    },
    { id: 'horror-classics', title: 'Classic Scares', source: { type: 'beforeYear', value: '1990' } },
  ],
}

const isStringList = (v: unknown) => v === undefined || (Array.isArray(v) && v.every((s) => typeof s === 'string'))

const isShelf = (v: unknown): v is Shelf =>
  isRecord(v) &&
  typeof v.id === 'string' &&
  typeof v.title === 'string' &&
  isRecord(v.source) &&
  SHELF_SOURCE_TYPES.includes(v.source.type as ShelfSourceType) &&
  typeof v.source.value === 'string' &&
  isStringList(v.ratings) &&
  isStringList(v.excludeGenres)

const isShelfConfig = (v: unknown): v is ShelfConfig =>
  isRecord(v) && Object.values(v).every((list) => Array.isArray(list) && list.every(isShelf))

/** Categories the user has edited override the defaults; untouched ones keep following them. */
export async function loadShelfOverrides(serverId: string, kind: LibraryKind): Promise<ShelfConfig> {
  return (await readJson(shelvesKey(serverId, kind), isShelfConfig)) ?? {}
}

export async function saveShelfOverrides(serverId: string, kind: LibraryKind, overrides: ShelfConfig): Promise<void> {
  await writeJson(shelvesKey(serverId, kind), overrides)
}

export const shelvesFor = (overrides: ShelfConfig, categoryId: string): Shelf[] =>
  overrides[categoryId] ?? DEFAULT_SHELVES[categoryId] ?? []

export const categoryLabelOf = (categoryId: string): string => {
  const name = categoryId.startsWith('genre:') ? categoryId.slice('genre:'.length) : categoryId
  return name.charAt(0).toUpperCase() + name.slice(1)
}

const normalizeName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function keywordPattern(value: string): RegExp | null {
  const words = value
    .split(',')
    .map((w) => w.trim())
    .filter(Boolean)
  // Anchored at the start of a word only, so "slash" also finds "slasher".
  return words.length ? new RegExp(`\\b(?:${words.map(escapeRegExp).join('|')})`, 'i') : null
}

interface ResolveContext {
  source: MediaSource
  kind: LibraryKind
  categoryId: string
  /** Titles in the category grid, sorted. */
  items: Metadatum[]
  signal: AbortSignal
}

async function ruleItems(shelf: Shelf, { source, kind, items, signal }: ResolveContext): Promise<Metadatum[]> {
  const { type, value } = shelf.source
  switch (type) {
    case 'collection':
      return [] // Handled by the collection lookup.
    case 'actor': {
      const keys = new Set((await source.getActorItems(kind, value, signal)).map((m) => m.ratingKey))
      return items.filter((m) => keys.has(m.ratingKey)).sort(byScore)
    }
    case 'genre':
      return items.filter((m) => hasGenre(m, value.trim())).sort(byScore)
    case 'title':
    case 'keywords': {
      const pattern = keywordPattern(value)
      if (!pattern) return []
      return items.filter((m) =>
        pattern.test(type === 'title' ? m.title : `${m.title} ${m.tagline ?? ''} ${m.summary ?? ''}`),
      )
    }
    case 'topRated':
      return [...items].sort(byScore)
    case 'beforeYear': {
      const year = Number(value)
      return items.filter((m) => (m.year ?? Number.POSITIVE_INFINITY) < year).sort(byScore)
    }
  }
}

export async function resolveShelves(context: ResolveContext, shelves: Shelf[]): Promise<ResolvedShelf[]> {
  const { source, kind, categoryId, signal } = context
  const collections = await source.listCollections(kind, signal)
  const label = categoryLabelOf(categoryId)
  const prefix = normalizeName(`${label}:`)
  const claimed = new Set<MediaCollection>()

  const find = (name: string) => collections.filter((c) => normalizeName(c.title) === normalizeName(name))

  const itemsOf = async (matches: MediaCollection[]) => {
    matches.forEach((c) => claimed.add(c))
    const lists = await Promise.all(matches.map((c) => source.getCollectionItems(kind, c, signal)))
    const seen = new Map(lists.flat().map((m) => [m.ratingKey, m]))
    return [...seen.values()]
  }

  const configured = await Promise.all(
    shelves.map(async (shelf): Promise<ResolvedShelf> => {
      const names = [`${label}: ${shelf.title}`, shelf.title]
      if (shelf.source.type === 'collection') names.unshift(`${label}: ${shelf.source.value}`, shelf.source.value)
      for (const name of names) {
        const matches = find(name)
        if (matches.length) {
          const items = await itemsOf(matches)
          if (items.length) return { id: shelf.id, title: shelf.title, items }
        }
      }
      const items = (await ruleItems(shelf, context)).filter(
        (m) =>
          (!shelf.ratings || shelf.ratings.includes(m.contentRating ?? '')) &&
          !shelf.excludeGenres?.some((genre) => hasGenre(m, genre)),
      )
      return { id: shelf.id, title: shelf.title, items: items.slice(0, ROW_LIMIT) }
    }),
  )

  const extras = new Map<string, MediaCollection[]>()
  for (const collection of collections) {
    const name = normalizeName(collection.title)
    if (claimed.has(collection) || !name.startsWith(prefix)) continue
    extras.set(name, [...(extras.get(name) ?? []), collection])
  }
  const discovered = await Promise.all(
    [...extras.values()].map(async (matches): Promise<ResolvedShelf> => {
      const title = matches[0].title.slice(matches[0].title.indexOf(':') + 1).trim()
      return { id: `collection:${matches[0].id}`, title, items: (await itemsOf(matches)).sort(byTitle) }
    }),
  )

  return [...configured, ...discovered].filter((shelf) => shelf.items.length > 0)
}
