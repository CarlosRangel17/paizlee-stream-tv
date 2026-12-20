import * as Crypto from 'expo-crypto'
import {
  PLEX_CLIENTS_URL,
  PLEX_TV_URL,
  PlexRequestError,
  fetchWithTimeout,
  isAbortError,
  plexHeaders,
} from '@/config/plex'
import { STORAGE_KEYS, isRecord, readJson, removeKey, writeJson } from '@/services/storage'
import type { PlexPin, PlexResource } from '@/types/plex'

const PIN_POLL_INTERVAL_MS = 2_000
const PROBE_TIMEOUT_MS = 2_500

export interface SavedServer {
  name: string
  clientIdentifier: string
  uri: string
  accessToken: string
  isLocal: boolean
  owned: boolean
}

export type Session =
  | { mode: 'demo' }
  | { mode: 'plex'; userToken: string; server: SavedServer | null }

// ── Client identity ─────────────────────────────────────────────────────────

let cachedClientId: string | null = null

const isString = (v: unknown): v is string => typeof v === 'string' && v.length > 0

/** One UUID per install; Plex lists this device under it in the account's authorized devices. */
export async function getClientIdentifier(): Promise<string> {
  if (cachedClientId) return cachedClientId
  const stored = await readJson(STORAGE_KEYS.clientId, isString)
  const id = stored ?? Crypto.randomUUID()
  if (!stored) await writeJson(STORAGE_KEYS.clientId, id)
  cachedClientId = id
  return id
}

// ── Session persistence ─────────────────────────────────────────────────────

const isSavedServer = (v: unknown): v is SavedServer =>
  isRecord(v) &&
  typeof v.name === 'string' &&
  typeof v.clientIdentifier === 'string' &&
  typeof v.uri === 'string' &&
  typeof v.accessToken === 'string'

const isSession = (v: unknown): v is Session =>
  isRecord(v) &&
  (v.mode === 'demo' ||
    (v.mode === 'plex' && typeof v.userToken === 'string' && (v.server === null || isSavedServer(v.server))))

export const loadSession = (): Promise<Session | null> => readJson(STORAGE_KEYS.session, isSession)
export const saveSession = (session: Session): Promise<void> => writeJson(STORAGE_KEYS.session, session)
export const clearSession = (): Promise<void> => removeKey(STORAGE_KEYS.session)

// ── 4-character PIN linking (plex.tv/link) ──────────────────────────────────

async function plexTvRequest<T>(url: string, init: RequestInit = {}, token?: string): Promise<T> {
  const clientId = await getClientIdentifier()
  let res: Response
  try {
    res = await fetchWithTimeout(url, {
      ...init,
      headers: { ...plexHeaders(clientId, token), ...(init.headers as Record<string, string> | undefined) },
    })
  } catch (err) {
    if (isAbortError(err) && init.signal?.aborted) throw err
    throw new PlexRequestError('Could not reach plex.tv. Check the internet connection on this device.', null)
  }
  if (!res.ok) {
    const hint = res.status === 401 ? ' — the account token was rejected. Sign in again.' : ''
    throw new PlexRequestError(`plex.tv responded ${res.status}${hint}`, res.status)
  }
  return (await res.json()) as T
}

/** Requests a short (non-"strong") PIN, which is the 4-character code users type at plex.tv/link. */
export function createPin(signal?: AbortSignal): Promise<PlexPin> {
  return plexTvRequest<PlexPin>(`${PLEX_TV_URL}/api/v2/pins?strong=false`, { method: 'POST', signal })
}

export function checkPin(id: number, signal?: AbortSignal): Promise<PlexPin> {
  return plexTvRequest<PlexPin>(`${PLEX_TV_URL}/api/v2/pins/${id}`, { signal })
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      const err = new Error('Aborted')
      err.name = 'AbortError'
      reject(err)
    })
  })
}

/**
 * Polls until the user links the PIN. Resolves with the auth token,
 * or `null` once the PIN expires so the caller can issue a fresh one.
 */
export async function pollPinForToken(pin: PlexPin, signal?: AbortSignal): Promise<string | null> {
  const expiresAt = Date.parse(pin.expiresAt) || Date.now() + pin.expiresIn * 1000
  while (Date.now() < expiresAt) {
    await sleep(PIN_POLL_INTERVAL_MS, signal)
    try {
      const latest = await checkPin(pin.id, signal)
      if (latest.authToken) return latest.authToken
    } catch (err) {
      if (isAbortError(err)) throw err
      // Transient network blips shouldn't cancel linking; keep polling until expiry.
    }
  }
  return null
}

// ── Server discovery ────────────────────────────────────────────────────────

export async function discoverServers(userToken: string, signal?: AbortSignal): Promise<PlexResource[]> {
  const resources = await plexTvRequest<PlexResource[]>(
    `${PLEX_CLIENTS_URL}/api/v2/resources?includeHttps=1&includeRelay=1`,
    { signal },
    userToken,
  )
  return resources
    .filter((r) => r.provides.split(',').map((p) => p.trim()).includes('server'))
    .sort((a, b) => Number(b.owned) - Number(a.owned) || Number(b.presence) - Number(a.presence))
}

export interface ConnectionCandidate {
  uri: string
  isLocal: boolean
}

/**
 * Connection tiers, best first: LAN (plain http to the LAN address, then the plex.direct uri),
 * remote HTTPS, then Plex relay.
 */
export function rankConnections(resource: PlexResource): ConnectionCandidate[][] {
  const local: ConnectionCandidate[] = []
  const remote: ConnectionCandidate[] = []
  const relay: ConnectionCandidate[] = []

  for (const c of resource.connections) {
    if (c.relay) {
      relay.push({ uri: c.uri, isLocal: false })
    } else if (c.local) {
      if (!c.IPv6) local.push({ uri: `http://${c.address}:${c.port}`, isLocal: true })
      local.push({ uri: c.uri, isLocal: true })
    } else {
      remote.push({ uri: c.uri, isLocal: false })
    }
  }

  const isHttps = (c: ConnectionCandidate) => Number(c.uri.startsWith('https://'))
  remote.sort((a, b) => isHttps(b) - isHttps(a))

  const dedupe = (list: ConnectionCandidate[]) =>
    list.filter((c, i) => list.findIndex((o) => o.uri === c.uri) === i)
  return [local, remote, relay].map(dedupe).filter((tier) => tier.length > 0)
}

export async function probeConnection(uri: string, token: string, signal?: AbortSignal): Promise<boolean> {
  const clientId = await getClientIdentifier()
  try {
    const res = await fetchWithTimeout(`${uri}/identity`, {
      headers: plexHeaders(clientId, token),
      timeoutMs: PROBE_TIMEOUT_MS,
      signal,
    })
    return res.ok
  } catch {
    return false
  }
}

/** Resolves with the first candidate that answers, or null if none do. */
function firstReachable(
  candidates: ConnectionCandidate[],
  token: string,
  signal?: AbortSignal,
): Promise<ConnectionCandidate | null> {
  return new Promise((resolve) => {
    let pending = candidates.length
    let settled = false
    for (const candidate of candidates) {
      void probeConnection(candidate.uri, token, signal).then((ok) => {
        pending -= 1
        if (settled) return
        if (ok) {
          settled = true
          resolve(candidate)
        } else if (pending === 0) {
          resolve(null)
        }
      })
    }
  })
}

export async function selectBestConnection(
  resource: PlexResource,
  userToken: string,
  signal?: AbortSignal,
): Promise<SavedServer | null> {
  const accessToken = resource.accessToken ?? userToken
  for (const tier of rankConnections(resource)) {
    const hit = await firstReachable(tier, accessToken, signal)
    if (signal?.aborted) return null
    if (hit) {
      return {
        name: resource.name,
        clientIdentifier: resource.clientIdentifier,
        uri: hit.uri,
        accessToken,
        isLocal: hit.isLocal,
        owned: resource.owned,
      }
    }
  }
  return null
}

/**
 * On launch: keep the saved connection if it still answers, otherwise rediscover
 * the same server (its LAN address may have changed) and pick a new connection.
 */
export async function revalidateServer(
  server: SavedServer,
  userToken: string,
  signal?: AbortSignal,
): Promise<SavedServer | null> {
  if (await probeConnection(server.uri, server.accessToken, signal)) return server
  const resources = await discoverServers(userToken, signal)
  const match = resources.find((r) => r.clientIdentifier === server.clientIdentifier)
  return match ? selectBestConnection(match, userToken, signal) : null
}
