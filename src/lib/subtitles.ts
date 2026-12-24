import type { PlexStream } from '@/types/plex'

/** Marks sideloaded tracks so they can be told apart from tracks embedded in the video. */
export const SIDECAR_PREFIX = 'pz-sub-'

export interface SubtitleOption {
  id: string
  /** Display name, e.g. "English". */
  language: string
  /** ISO 639 code, lower case; empty when unknown. */
  languageCode: string
  /** Badge text: SRT, ASS, SSA, PGS… */
  format?: string
  /** Extra description such as a track title. */
  detail?: string
  forced: boolean
  sdh: boolean
  external: boolean
  /** Plex stream id, for server-side burn-in. */
  plexStreamId?: number
  /** External text file the player can load itself. */
  sidecar?: { uri: string; mimeType: string }
  /** Position in the native player's text track list. */
  nativeIndex?: number
}

/** The subset of react-native-video's text track that matters here. */
export interface NativeTextTrack {
  index: number
  title?: string
  language?: string
  type?: string | null
}

export type SubtitleSelection = { type: 'disabled' } | { type: 'title'; value: string } | { type: 'index'; value: number }

const FORMATS: Record<string, string> = {
  srt: 'SRT',
  subrip: 'SRT',
  ass: 'ASS',
  ssa: 'SSA',
  pgs: 'PGS',
  hdmv_pgs_subtitle: 'PGS',
  vobsub: 'VOBSUB',
  dvd_subtitle: 'VOBSUB',
  mov_text: 'TX3G',
  webvtt: 'VTT',
  vtt: 'VTT',
  'application/x-subrip': 'SRT',
  'text/x-ssa': 'SSA',
  'application/pgs': 'PGS',
  'text/vtt': 'VTT',
}

const SIDECAR_MIME: Record<string, string> = {
  SRT: 'application/x-subrip',
  ASS: 'text/x-ssa',
  SSA: 'text/x-ssa',
  VTT: 'text/vtt',
}

// Hermes has no Intl.DisplayNames; native tracks only report codes.
const LANGUAGES: Record<string, string> = {
  en: 'English', es: 'Spanish', fr: 'French', de: 'German', it: 'Italian', pt: 'Portuguese', ja: 'Japanese',
  ko: 'Korean', zh: 'Chinese', ru: 'Russian', nl: 'Dutch', sv: 'Swedish', no: 'Norwegian', da: 'Danish',
  fi: 'Finnish', pl: 'Polish', ar: 'Arabic', hi: 'Hindi', he: 'Hebrew', tr: 'Turkish', el: 'Greek',
}

const ISO3: Record<string, string> = {
  eng: 'en', spa: 'es', fre: 'fr', fra: 'fr', ger: 'de', deu: 'de', ita: 'it', por: 'pt', jpn: 'ja', kor: 'ko',
  chi: 'zh', zho: 'zh', rus: 'ru', dut: 'nl', nld: 'nl', swe: 'sv', nor: 'no', dan: 'da', fin: 'fi', pol: 'pl',
  ara: 'ar', hin: 'hi', heb: 'he', tur: 'tr', gre: 'el', ell: 'el',
}

export function normalizeLanguage(code: string | undefined): string {
  const base = (code ?? '').toLowerCase().split(/[-_]/)[0]
  if (base === 'und' || base === 'unknown') return ''
  return ISO3[base] ?? base
}

function languageName(code: string): string {
  return LANGUAGES[code] ?? (code ? code.toUpperCase() : 'Unknown')
}

export function formatBadge(codec: string | undefined): string | undefined {
  if (!codec) return undefined
  const key = codec.toLowerCase()
  return FORMATS[key] ?? (key.includes('/') ? undefined : key.toUpperCase())
}

/** Subtitle choices described by Plex metadata, in file order. */
export function plexSubtitleOptions(
  streams: PlexStream[] | undefined,
  sidecarUrl: (key: string) => string,
): SubtitleOption[] {
  return (streams ?? [])
    .filter((stream) => stream.streamType === 3)
    .sort((a, b) => (a.index ?? Number.MAX_SAFE_INTEGER) - (b.index ?? Number.MAX_SAFE_INTEGER))
    .map((stream) => {
      const format = formatBadge(stream.codec)
      const languageCode = normalizeLanguage(stream.languageTag ?? stream.languageCode)
      const mimeType = stream.key && format ? SIDECAR_MIME[format] : undefined
      return {
        id: `plex-${stream.id}`,
        language: stream.language ?? languageName(languageCode),
        languageCode,
        format,
        detail: stream.title,
        forced: stream.forced === true || /\bforced\b/i.test(stream.title ?? ''),
        sdh: stream.hearingImpaired === true || /\b(sdh|cc)\b/i.test(stream.title ?? ''),
        external: Boolean(stream.key),
        plexStreamId: stream.id,
        sidecar: stream.key && mimeType ? { uri: sidecarUrl(stream.key), mimeType } : undefined,
      }
    })
}

/**
 * Combines Plex's list with what the player actually exposes. Embedded tracks are only
 * matched while direct playing, since a transcode no longer carries them.
 */
export function mergeNativeTracks(
  options: SubtitleOption[],
  tracks: NativeTextTrack[],
  directPlay: boolean,
): SubtitleOption[] {
  const inStream = tracks.filter((track) => !track.title?.startsWith(SIDECAR_PREFIX))
  const embedded = directPlay ? options.filter((option) => !option.external) : []
  const matches = new Map<string, number>()
  const claimed = new Set<number>()
  const sameCount = embedded.length === inStream.length

  embedded.forEach((option, ordinal) => {
    const fits = (track: NativeTextTrack) => {
      const code = normalizeLanguage(track.language)
      return !code || !option.languageCode || code === option.languageCode
    }
    let track: NativeTextTrack | undefined = sameCount && fits(inStream[ordinal]) ? inStream[ordinal] : undefined
    if (!track) {
      // Counts differ: take the nth track of this language.
      const nth = embedded.slice(0, ordinal).filter((o) => o.languageCode === option.languageCode).length
      track = inStream.filter((t) => normalizeLanguage(t.language) === option.languageCode)[nth]
    }
    if (track && !claimed.has(track.index)) {
      claimed.add(track.index)
      matches.set(option.id, track.index)
    }
  })

  const merged = options.map((option) =>
    matches.has(option.id) ? { ...option, nativeIndex: matches.get(option.id) } : option,
  )
  const extras = inStream
    .filter((track) => !claimed.has(track.index))
    .map((track): SubtitleOption => {
      const languageCode = normalizeLanguage(track.language)
      const title = track.title && !/^Track \d+$/.test(track.title) ? track.title : undefined
      return {
        id: `native-${track.index}`,
        language: languageName(languageCode),
        languageCode,
        format: formatBadge(track.type ?? undefined),
        detail: title,
        forced: /\bforced\b/i.test(title ?? ''),
        sdh: /\b(sdh|cc)\b/i.test(title ?? ''),
        external: false,
        nativeIndex: track.index,
      }
    })
  return [...merged, ...extras]
}

/** English SRT, full dialogue over forced or SDH. Undefined means subtitles stay off. */
export function defaultSubtitle(options: SubtitleOption[]): SubtitleOption | undefined {
  const rank = (option: SubtitleOption) => (option.forced ? 4 : 0) + (option.sdh ? 2 : 0) + (option.external ? 0 : 1)
  return options
    .filter((option) => option.format === 'SRT' && option.languageCode === 'en' && !option.forced)
    .sort((a, b) => rank(a) - rank(b))[0]
}

/**
 * Whether the server has to draw this track into the picture. `nativeKnown` means the
 * direct-play file has loaded, so a missing track really is missing.
 */
export function needsBurnIn(option: SubtitleOption, directPlayable: boolean, nativeKnown: boolean): boolean {
  if (option.plexStreamId === undefined || option.sidecar) return false
  if (option.external) return true
  return !directPlayable || (nativeKnown && option.nativeIndex === undefined)
}

export function subtitleSelection(
  option: SubtitleOption | undefined,
  burnedStreamId: number | undefined,
): SubtitleSelection {
  if (!option) return { type: 'disabled' }
  // Already part of the picture; a second overlay would double it.
  if (burnedStreamId !== undefined && option.plexStreamId === burnedStreamId) return { type: 'disabled' }
  if (option.sidecar) return { type: 'title', value: `${SIDECAR_PREFIX}${option.plexStreamId}` }
  if (option.nativeIndex !== undefined) return { type: 'index', value: option.nativeIndex }
  return { type: 'disabled' }
}
