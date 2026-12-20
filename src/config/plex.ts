import Constants from 'expo-constants'

export const PLEX_PRODUCT = 'Paizlee Stream'
export const PLEX_TV_URL = 'https://plex.tv'
export const PLEX_CLIENTS_URL = 'https://clients.plex.tv'
export const PLEX_LINK_URL = 'plex.tv/link'

const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0'

/** Identity headers Plex expects on every request; the client id must stay stable per install. */
export function plexHeaders(clientIdentifier: string, token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Plex-Product': PLEX_PRODUCT,
    'X-Plex-Version': APP_VERSION,
    'X-Plex-Client-Identifier': clientIdentifier,
    'X-Plex-Platform': 'Android',
    'X-Plex-Device': 'Android TV',
    'X-Plex-Device-Name': PLEX_PRODUCT,
  }
  if (token) headers['X-Plex-Token'] = token
  return headers
}

export class PlexRequestError extends Error {
  readonly status: number | null

  constructor(message: string, status: number | null) {
    super(message)
    this.name = 'PlexRequestError'
    this.status = status
  }
}

export const isAbortError = (err: unknown): boolean => err instanceof Error && err.name === 'AbortError'

/** Fetch with a hard timeout that also respects an outer abort signal. */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit & { timeoutMs?: number } = {},
): Promise<Response> {
  const { timeoutMs = 10_000, signal, ...rest } = init
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  const onOuterAbort = () => controller.abort()
  signal?.addEventListener('abort', onOuterAbort)
  try {
    return await fetch(url, { ...rest, signal: controller.signal })
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onOuterAbort)
  }
}
