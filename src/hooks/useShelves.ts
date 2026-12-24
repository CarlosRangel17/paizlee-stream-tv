import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMediaSource } from '@/context/SessionContext'
import {
  loadShelfOverrides,
  resolveShelves,
  saveShelfOverrides,
  shelvesFor,
  type ResolvedShelf,
  type Shelf,
  type ShelfConfig,
} from '@/services/shelves'
import type { LibraryKind } from '@/types/app'
import type { Metadatum } from '@/types/plex'

const NONE: ResolvedShelf[] = []

/**
 * Shelf definitions and their contents for one category. `categoryId` is null on "All",
 * which is a plain grid.
 */
export function useShelves(kind: LibraryKind, categoryId: string | null, items: Metadatum[]) {
  const source = useMediaSource()
  const scope = `${source.id}:${kind}`
  const [stored, setStored] = useState<{ scope: string; overrides: ShelfConfig } | null>(null)
  const [resolved, setResolved] = useState<{ key: string; shelves: ResolvedShelf[] } | null>(null)
  const overrides = stored?.scope === scope ? stored.overrides : null

  useEffect(() => {
    let cancelled = false
    void loadShelfOverrides(source.id, kind).then((next) => {
      if (!cancelled) setStored({ scope, overrides: next })
    })
    return () => {
      cancelled = true
    }
  }, [kind, scope, source])

  const shelves = useMemo(
    () => (categoryId && overrides ? shelvesFor(overrides, categoryId) : []),
    [categoryId, overrides],
  )
  const resolveKey = categoryId ? `${scope}:${categoryId}` : null

  useEffect(() => {
    if (!categoryId || !resolveKey || !overrides) return
    const controller = new AbortController()
    resolveShelves({ source, kind, categoryId, items, signal: controller.signal }, shelves)
      .catch(() => NONE) // Shelves are extras; the grid below still works without them.
      .then((next) => {
        if (!controller.signal.aborted) setResolved({ key: resolveKey, shelves: next })
      })
    return () => controller.abort()
  }, [categoryId, items, kind, overrides, resolveKey, shelves, source])

  const update = useCallback(
    (next: Shelf[] | null) => {
      if (!categoryId || !overrides) return
      const config = { ...overrides }
      if (next) config[categoryId] = next
      else delete config[categoryId]
      setStored({ scope, overrides: config })
      void saveShelfOverrides(source.id, kind, config)
    },
    [categoryId, kind, overrides, scope, source],
  )

  // After an edit the previous rows stay up until the new ones arrive.
  const current = resolveKey && resolved?.key === resolveKey ? resolved.shelves : null

  return {
    shelves,
    resolved: current ?? NONE,
    loading: resolveKey !== null && current === null,
    update,
  }
}
