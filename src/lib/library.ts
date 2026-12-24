import type { Media, Metadatum } from '@/types/plex'

export const ROW_LIMIT = 40

export const tagsOf = (tags: { tag: string }[] | undefined): string[] => (tags ?? []).map((t) => t.tag)

export const hasGenre = (m: Metadatum, genre: string): boolean =>
  (m.Genre ?? []).some((g) => g.tag.toLowerCase() === genre.toLowerCase())

export const hasActor = (m: Metadatum, actor: string): boolean =>
  (m.Role ?? []).some((r) => r.tag.toLowerCase() === actor.toLowerCase())

export const hasDirector = (m: Metadatum, director: string): boolean =>
  (m.Director ?? []).some((d) => d.tag.toLowerCase() === director.toLowerCase())

export const score = (m: Metadatum): number => m.audienceRating ?? m.rating ?? 0

export const byScore = (a: Metadatum, b: Metadatum): number => score(b) - score(a)
export const byAddedAt = (a: Metadatum, b: Metadatum): number => b.addedAt - a.addedAt

/** Jump-rail buckets: digits and symbols share `#`, which sorts ahead of A–Z. */
export const ALPHABET: readonly string[] = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

const titleCollator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
const sortKeys = new WeakMap<Metadatum, { text: string; letter: string }>()

function sortKeyOf(m: Metadatum): { text: string; letter: string } {
  let key = sortKeys.get(m)
  if (!key) {
    // Plex only sends `titleSort` when it differs from the title (e.g. a dropped leading "The").
    const text = (m.titleSort ?? m.title)
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
    const first = text.charAt(0).toUpperCase()
    key = { text, letter: first >= 'A' && first <= 'Z' ? first : '#' }
    sortKeys.set(m, key)
  }
  return key
}

export const letterOf = (m: Metadatum): string => sortKeyOf(m).letter

export const byTitle = (a: Metadatum, b: Metadatum): number => {
  const x = sortKeyOf(a)
  const y = sortKeyOf(b)
  if ((x.letter === '#') !== (y.letter === '#')) return x.letter === '#' ? -1 : 1
  return titleCollator.compare(x.text, y.text)
}

/** Index of the first title under each letter, for a list already sorted with `byTitle`. */
export function letterIndex(items: Metadatum[]): Map<string, number> {
  const index = new Map<string, number>()
  items.forEach((item, i) => {
    const letter = letterOf(item)
    if (!index.has(letter)) index.set(letter, i)
  })
  return index
}

/** `1372` → `1,372 Items`. */
export function formatItemCount(count: number): string {
  return `${String(count).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} ${count === 1 ? 'Item' : 'Items'}`
}

export function recentlyAdded(items: Metadatum[], limit = ROW_LIMIT): Metadatum[] {
  return [...items].sort(byAddedAt).slice(0, limit)
}

/** Genres present in a library, most common first. */
export function genresByCount(items: Metadatum[]): { genre: string; count: number }[] {
  const counts = new Map<string, number>()
  for (const m of items) for (const g of tagsOf(m.Genre)) counts.set(g, (counts.get(g) ?? 0) + 1)
  return [...counts.entries()]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre))
}

export function normalizeForSearch(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function matchesSearch(m: Metadatum, query: string): boolean {
  const q = normalizeForSearch(query)
  if (!q) return false
  const fields = [
    m.title,
    m.originalTitle ?? '',
    m.grandparentTitle ?? '',
    ...tagsOf(m.Genre),
    ...tagsOf(m.Role),
    ...tagsOf(m.Director),
  ]
  return fields.some((s) => normalizeForSearch(s).includes(q))
}

export interface CatalogPill {
  id: string
  label: string
}

/** All, Horror, Comedy, then remaining library genres (Horror/Comedy already pinned). */
export function catalogPills(genres: string[]): CatalogPill[] {
  const pills: CatalogPill[] = [
    { id: 'all', label: 'All' },
    { id: 'horror', label: 'Horror' },
    { id: 'comedy', label: 'Comedy' },
  ]
  for (const genre of genres) {
    const lower = genre.toLowerCase()
    if (lower === 'horror' || lower === 'comedy') continue
    pills.push({ id: `genre:${genre}`, label: genre })
  }
  return pills
}

export function formatResolution(value: string | undefined): string | null {
  if (!value) return null
  return /^\d+$/.test(value) ? `${value}p` : value.toUpperCase()
}

export function formatAudio(media: Media | undefined): string | null {
  if (!media) return null
  const codec = media.audioCodec?.toUpperCase()
  const channels =
    media.audioChannels === 8 ? '7.1' : media.audioChannels === 6 ? '5.1' : media.audioChannels ? `${media.audioChannels}.0` : null
  return [codec, channels].filter(Boolean).join(' ') || null
}

export function uniqueByRatingKey(items: Metadatum[]): Metadatum[] {
  const seen = new Set<string>()
  const result: Metadatum[] = []
  for (const item of items) {
    if (seen.has(item.ratingKey)) continue
    seen.add(item.ratingKey)
    result.push(item)
  }
  return result
}

export function formatDuration(ms: number | undefined): string | null {
  if (!ms) return null
  const totalMin = Math.round(ms / 60000)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return h ? `${h}h ${m}m` : `${m}m`
}

/** Clock display for the player OSD, e.g. 1:02:03 or 4:05. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const mm = String(m).padStart(h ? 2 : 1, '0')
  return `${h ? `${h}:` : ''}${mm}:${String(sec).padStart(2, '0')}`
}

/** Card subtitle: year for movies, "S1 · E3" for episodes, season count for shows. */
export function subtitleOf(m: Metadatum): string | undefined {
  if (m.type === 'episode') return `S${m.parentIndex ?? '?'} · E${m.index ?? '?'}`
  if (m.type === 'show' && m.childCount) return `${m.childCount} season${m.childCount === 1 ? '' : 's'}`
  return m.year?.toString()
}

/** Card title: episodes are labelled by their show. */
export function displayTitleOf(m: Metadatum): string {
  return m.type === 'episode' ? (m.grandparentTitle ?? m.title) : m.title
}
