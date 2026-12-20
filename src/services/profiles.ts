import { STORAGE_KEYS, isRecord, readJson, writeJson } from '@/services/storage'

export const PROFILE_COLORS = ['#a855f7', '#fbbf24', '#22d3ee', '#f472b6', '#4ade80', '#fb923c'] as const

export interface HouseholdProfile {
  id: string
  name: string
  color: string
  createdAt: number
}

export const DEFAULT_PROFILES: HouseholdProfile[] = [
  { id: 'paizlee', name: 'Paizlee', color: PROFILE_COLORS[0], createdAt: 0 },
  { id: 'admin', name: 'Admin', color: PROFILE_COLORS[1], createdAt: 0 },
]

const isProfile = (v: unknown): v is HouseholdProfile =>
  isRecord(v) && typeof v.id === 'string' && typeof v.name === 'string' && typeof v.color === 'string'

const isProfileList = (v: unknown): v is HouseholdProfile[] => Array.isArray(v) && v.length > 0 && v.every(isProfile)

const isString = (v: unknown): v is string => typeof v === 'string' && v.length > 0

export async function loadProfiles(): Promise<HouseholdProfile[]> {
  return (await readJson(STORAGE_KEYS.profiles, isProfileList)) ?? DEFAULT_PROFILES
}

export async function saveProfiles(profiles: HouseholdProfile[]): Promise<void> {
  await writeJson(STORAGE_KEYS.profiles, profiles)
}

export async function loadActiveProfileId(): Promise<string | null> {
  return readJson(STORAGE_KEYS.activeProfile, isString)
}

export async function saveActiveProfileId(id: string): Promise<void> {
  await writeJson(STORAGE_KEYS.activeProfile, id)
}

export function createProfile(name: string, color: string, existingCount: number): HouseholdProfile {
  return {
    id: `p-${Date.now().toString(36)}`,
    name: name.trim() || 'New Profile',
    color: color || PROFILE_COLORS[existingCount % PROFILE_COLORS.length],
    createdAt: Date.now(),
  }
}
