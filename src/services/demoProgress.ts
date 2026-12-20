import { demoProgressKey, isRecord, readJson, writeJson } from '@/services/storage'
import type { PlaybackState } from '@/services/mediaSource'
import type { Metadatum } from '@/types/plex'

const MIN_RECORD_MS = 5_000
const WATCHED_RATIO = 0.95

export interface DemoProgressEntry {
  positionMs: number
  durationMs: number
  updatedAt: number
  watched: boolean
}

export type DemoProgressMap = Record<string, DemoProgressEntry>

const isEntry = (v: unknown): v is DemoProgressEntry =>
  isRecord(v) &&
  typeof v.positionMs === 'number' &&
  typeof v.durationMs === 'number' &&
  typeof v.updatedAt === 'number' &&
  typeof v.watched === 'boolean'

const isMap = (v: unknown): v is DemoProgressMap => isRecord(v) && Object.values(v).every(isEntry)

export async function loadDemoProgress(profileId: string): Promise<DemoProgressMap> {
  return (await readJson(demoProgressKey(profileId), isMap)) ?? {}
}

export async function saveDemoProgress(profileId: string, map: DemoProgressMap): Promise<void> {
  await writeJson(demoProgressKey(profileId), map)
}

export function applyDemoProgress(item: Metadatum, entry: DemoProgressEntry | undefined): Metadatum {
  if (!entry) return item
  if (entry.watched) {
    return { ...item, viewOffset: undefined, lastViewedAt: Math.round(entry.updatedAt / 1000) }
  }
  return {
    ...item,
    viewOffset: entry.positionMs,
    duration: item.duration ?? entry.durationMs,
    lastViewedAt: Math.round(entry.updatedAt / 1000),
  }
}

export function nextDemoProgress(
  prev: DemoProgressMap,
  ratingKey: string,
  state: PlaybackState,
  timeMs: number,
  durationMs: number,
): DemoProgressMap {
  const finished = durationMs > 0 && timeMs / durationMs >= WATCHED_RATIO
  if (finished) {
    return {
      ...prev,
      [ratingKey]: { positionMs: durationMs, durationMs, updatedAt: Date.now(), watched: true },
    }
  }
  if (timeMs < MIN_RECORD_MS && state !== 'stopped') return prev
  return {
    ...prev,
    [ratingKey]: {
      positionMs: Math.max(0, Math.round(timeMs)),
      durationMs: Math.max(0, Math.round(durationMs)),
      updatedAt: Date.now(),
      watched: false,
    },
  }
}
