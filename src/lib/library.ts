import type { Metadatum } from '@/types/plex'

export const ROW_LIMIT = 40

export const tagsOf = (tags: { tag: string }[] | undefined): string[] => (tags ?? []).map((t) => t.tag)

export const score = (m: Metadatum): number => m.audienceRating ?? m.rating ?? 0

export const byScore = (a: Metadatum, b: Metadatum): number => score(b) - score(a)
export const byAddedAt = (a: Metadatum, b: Metadatum): number => b.addedAt - a.addedAt
export const byTitle = (a: Metadatum, b: Metadatum): number =>
  (a.titleSort ?? a.title).localeCompare(b.titleSort ?? b.title)

export function recentlyAdded(items: Metadatum[], limit = ROW_LIMIT): Metadatum[] {
  return [...items].sort(byAddedAt).slice(0, limit)
}

export function normalizeForSearch(s: string): string {
  return s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function formatDuration(ms: number | undefined): string | null {
  if (!ms) return null
  const totalMin = Math.round(ms / 60000)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return h ? `${h}h ${m}m` : `${m}m`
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
