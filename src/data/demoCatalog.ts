import type { Metadatum, Tag } from '@/types/plex'

// Self-contained catalog for Demo Mode (Google Play review, no media server required).
// Every title is public domain or Creative Commons (Blender Foundation films are CC-BY 3.0).
// Streams are served by the Internet Archive and Unified Streaming; artwork by Wikimedia Commons.

const ARCHIVE = 'https://archive.org/download'
const COMMONS = 'https://thumb.wikimedia.org/wikipedia/commons/thumb'

/** Days before "now" so Recently Added ordering stays stable across reviews. */
const CATALOG_EPOCH = 1_766_000_000
const addedDaysAgo = (days: number) => CATALOG_EPOCH - days * 86_400

const tags = (...names: string[]): Tag[] => names.map((tag) => ({ tag }))

interface DemoTitle {
  ratingKey: string
  type: 'movie' | 'show'
  title: string
  year: number
  summary: string
  tagline?: string
  studio: string
  contentRating: string
  durationSec?: number
  thumb: string
  art?: string
  stream?: string
  genres: string[]
  directors?: string[]
  cast?: string[]
  addedDaysAgo: number
  progress?: number
  lastViewedDaysAgo?: number
  childCount?: number
  leafCount?: number
}

let mediaId = 1

function media(stream: string, durationMs: number): Metadatum['Media'] {
  const id = mediaId++
  const container = stream.endsWith('.m3u8') ? 'hls' : 'mp4'
  return [
    {
      id,
      duration: durationMs,
      container,
      videoResolution: '1080',
      audioCodec: 'aac',
      audioChannels: 2,
      Part: [{ id, key: stream, duration: durationMs, file: stream, size: 0, container }],
    },
  ]
}

function toMetadatum(t: DemoTitle): Metadatum {
  const duration = t.durationSec ? Math.round(t.durationSec * 1000) : undefined
  return {
    ratingKey: t.ratingKey,
    key: `/library/metadata/${t.ratingKey}`,
    guid: `paizlee-demo://${t.type}/${t.ratingKey}`,
    type: t.type,
    title: t.title,
    year: t.year,
    summary: t.summary,
    tagline: t.tagline,
    studio: t.studio,
    contentRating: t.contentRating,
    duration,
    thumb: t.thumb,
    art: t.art ?? t.thumb,
    addedAt: addedDaysAgo(t.addedDaysAgo),
    Genre: tags(...t.genres),
    Director: t.directors ? tags(...t.directors) : undefined,
    Role: t.cast ? tags(...t.cast) : undefined,
    Media: t.stream && duration ? media(t.stream, duration) : undefined,
    viewOffset: t.progress && duration ? Math.round(duration * t.progress) : undefined,
    lastViewedAt: t.lastViewedDaysAgo !== undefined ? addedDaysAgo(t.lastViewedDaysAgo) : undefined,
    childCount: t.childCount,
    leafCount: t.leafCount,
  }
}

const MOVIES: DemoTitle[] = [
  {
    ratingKey: 'demo-tears-of-steel',
    type: 'movie',
    title: 'Tears of Steel',
    year: 2012,
    tagline: 'A last stand to save the world, one memory at a time.',
    summary:
      'In a future Amsterdam, a group of warriors and scientists gather at the Oude Kerk to stage a crucial event from the past, hoping to rescue the world from destructive robots.',
    studio: 'Blender Foundation',
    contentRating: 'Not Rated',
    durationSec: 734,
    thumb: `${COMMONS}/7/70/Tos-poster.png/500px-Tos-poster.png`,
    stream: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
    genres: ['Science Fiction', 'Short'],
    directors: ['Ian Hubert'],
    cast: ['Derek de Lint', 'Sergio Hasselbaink', 'Rogier Schippers', 'Vanja Rukavina', 'Denise Rebergen'],
    addedDaysAgo: 1,
    progress: 0.12,
    lastViewedDaysAgo: 3,
  },
  {
    ratingKey: 'demo-sintel',
    type: 'movie',
    title: 'Sintel',
    year: 2010,
    tagline: 'A lonely journey to find a lost friend.',
    summary:
      'A young woman named Sintel searches desperately for a baby dragon she once rescued, crossing frozen wastes and hostile lands — only to learn what time has made of them both.',
    studio: 'Blender Foundation',
    contentRating: 'Not Rated',
    durationSec: 888,
    thumb: `${COMMONS}/8/8f/Sintel_poster.jpg/500px-Sintel_poster.jpg`,
    stream: `${ARCHIVE}/Sintel/sintel-2048-stereo.mp4`,
    genres: ['Animation', 'Fantasy', 'Short'],
    directors: ['Colin Levy'],
    cast: ['Halina Reijn', 'Thom Hoffman'],
    addedDaysAgo: 2,
    progress: 0.38,
    lastViewedDaysAgo: 0,
  },
  {
    ratingKey: 'demo-big-buck-bunny',
    type: 'movie',
    title: 'Big Buck Bunny',
    year: 2008,
    tagline: 'The story of a giant rabbit with a heart bigger than himself.',
    summary:
      'A good-natured giant rabbit is pushed too far by three bullying rodents, and decides the forest has seen enough of their pranks.',
    studio: 'Blender Foundation',
    contentRating: 'Not Rated',
    durationSec: 596.5,
    thumb: `${COMMONS}/c/c5/Big_buck_bunny_poster_big.jpg/500px-Big_buck_bunny_poster_big.jpg`,
    stream: `${ARCHIVE}/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4`,
    genres: ['Animation', 'Comedy', 'Short'],
    directors: ['Sacha Goedegebure'],
    addedDaysAgo: 4,
  },
  {
    ratingKey: 'demo-elephants-dream',
    type: 'movie',
    title: 'Elephants Dream',
    year: 2006,
    summary:
      'Two men, the seasoned Proog and the restless Emo, wander an endless and ever-shifting machine, each seeing a completely different world in it.',
    studio: 'Blender Foundation',
    contentRating: 'Not Rated',
    durationSec: 653.85,
    thumb: `${COMMONS}/0/0c/ElephantsDreamPoster.jpg/500px-ElephantsDreamPoster.jpg`,
    stream: `${ARCHIVE}/ElephantsDream/ed_hd.mp4`,
    genres: ['Animation', 'Science Fiction', 'Short'],
    directors: ['Bassam Kurdali'],
    cast: ['Tygo Gernandt', 'Cas Jansen'],
    addedDaysAgo: 6,
  },
  {
    ratingKey: 'demo-night-of-the-living-dead',
    type: 'movie',
    title: 'Night of the Living Dead',
    year: 1968,
    tagline: 'They keep coming back in a bloodthirsty lust for human flesh!',
    summary:
      'Strangers take refuge in an isolated Pennsylvania farmhouse as the recently dead rise and lay siege, and the survivors turn on each other over how to stay alive until dawn.',
    studio: 'Image Ten',
    contentRating: 'Not Rated',
    durationSec: 5750.47,
    thumb: `${COMMONS}/7/7d/Night_of_the_Living_Dead_%281968%29_Title_Screen.png/500px-Night_of_the_Living_Dead_%281968%29_Title_Screen.png`,
    stream: `${ARCHIVE}/NightOfTheLivingDead1968-Restored/Notld1968Restoration-desktop.mp4`,
    genres: ['Horror', 'Thriller'],
    directors: ['George A. Romero'],
    cast: ['Duane Jones', "Judith O'Dea", 'Karl Hardman', 'Marilyn Eastman', 'Keith Wayne'],
    addedDaysAgo: 9,
    progress: 0.62,
    lastViewedDaysAgo: 1,
  },
  {
    ratingKey: 'demo-charade',
    type: 'movie',
    title: 'Charade',
    year: 1963,
    tagline: 'You can expect the unexpected!',
    summary:
      "After her husband is murdered, Regina Lampert is pursued across Paris by three of his old partners in crime — and a charming stranger whose name keeps changing — all hunting a fortune she doesn't have.",
    studio: 'Universal Pictures',
    contentRating: 'Approved',
    durationSec: 6785.01,
    thumb: `${COMMONS}/f/fd/Charade_%281963_poster%29.jpg/500px-Charade_%281963_poster%29.jpg`,
    stream: `${ARCHIVE}/charade-1963-cary-grant-audrey-hepburn-comedy-mystery-romance-thriller-full-movie/Charade_READY.mp4`,
    genres: ['Comedy', 'Mystery', 'Romance'],
    directors: ['Stanley Donen'],
    cast: ['Cary Grant', 'Audrey Hepburn', 'Walter Matthau', 'James Coburn', 'George Kennedy'],
    addedDaysAgo: 12,
  },
  {
    ratingKey: 'demo-his-girl-friday',
    type: 'movie',
    title: 'His Girl Friday',
    year: 1940,
    summary:
      'Newspaper editor Walter Burns learns his ex-wife and star reporter Hildy Johnson is about to remarry and leave the business, so he lures her into covering one last explosive story.',
    studio: 'Columbia Pictures',
    contentRating: 'Passed',
    durationSec: 5504.57,
    thumb: `${COMMONS}/2/21/His_Girl_Friday_%281940_poster%29_crop.jpg/500px-His_Girl_Friday_%281940_poster%29_crop.jpg`,
    stream: `${ARCHIVE}/his_girl_friday/his_girl_friday.mp4`,
    genres: ['Comedy', 'Romance'],
    directors: ['Howard Hawks'],
    cast: ['Cary Grant', 'Rosalind Russell', 'Ralph Bellamy', 'Gene Lockhart'],
    addedDaysAgo: 15,
  },
  {
    ratingKey: 'demo-plan-9',
    type: 'movie',
    title: 'Plan 9 from Outer Space',
    year: 1957,
    tagline: 'Unspeakable horrors from outer space paralyze the living and resurrect the dead!',
    summary:
      "Aliens resurrect Earth's dead as a warning to humanity, and an airline pilot, his wife and a pair of baffled police officers stumble into their graveyard scheme.",
    studio: 'Reynolds Pictures',
    contentRating: 'Not Rated',
    durationSec: 4700.16,
    thumb: `${COMMONS}/b/bf/Plan_9_Alternative_poster.jpg/500px-Plan_9_Alternative_poster.jpg`,
    stream: `${ARCHIVE}/plan-9-from-outer-space/plan-9-from-outer-space.mp4`,
    genres: ['Science Fiction', 'Horror'],
    directors: ['Ed Wood'],
    cast: ['Gregory Walcott', 'Mona McKinnon', 'Tor Johnson', 'Vampira', 'Bela Lugosi'],
    addedDaysAgo: 20,
  },
]

const SUPERMAN_THUMB = `${COMMONS}/1/12/Supermanshorttitle.PNG/500px-Supermanshorttitle.PNG`
const STOOGES_THUMB = `${COMMONS}/a/a2/Three_Stooges_1937.jpg/500px-Three_Stooges_1937.jpg`

const SHOWS: DemoTitle[] = [
  {
    ratingKey: 'demo-superman',
    type: 'show',
    title: 'Superman',
    year: 1941,
    summary:
      "Max Fleischer's landmark Technicolor cartoons follow the Man of Steel as he battles mad scientists, giant robots and natural disasters in Metropolis.",
    studio: 'Fleischer Studios',
    contentRating: 'TV-G',
    thumb: SUPERMAN_THUMB,
    genres: ['Animation', 'Action', 'Science Fiction'],
    cast: ['Bud Collyer', 'Joan Alexander', 'Jackson Beck'],
    addedDaysAgo: 3,
    childCount: 2,
    leafCount: 6,
  },
  {
    ratingKey: 'demo-three-stooges',
    type: 'show',
    title: 'The Three Stooges',
    year: 1936,
    summary:
      'Moe, Larry, Curly and Shemp bring their trademark slapstick to courtrooms, tailor shops, palaces and one very complicated wedding.',
    studio: 'Columbia Pictures',
    contentRating: 'TV-G',
    thumb: STOOGES_THUMB,
    genres: ['Comedy', 'Short'],
    cast: ['Moe Howard', 'Larry Fine', 'Curly Howard', 'Shemp Howard'],
    addedDaysAgo: 8,
    childCount: 3,
    leafCount: 4,
  },
]

interface DemoEpisode {
  ratingKey: string
  show: DemoTitle
  season: number
  index: number
  title: string
  year: number
  summary: string
  durationSec: number
  stream: string
  thumb?: string
  progress?: number
  lastViewedDaysAgo?: number
}

const supermanEpisode = (index: number, season: number, year: number, title: string, durationSec: number, summary: string) => ({
  ratingKey: `demo-superman-e${index}`,
  show: SHOWS[0],
  season,
  index,
  title,
  year,
  summary,
  durationSec,
  stream: `${ARCHIVE}/superman-fleischer-brothers-animated-series-1941-1943/${encodeURIComponent(
    `Superman E${String(index).padStart(2, '0')} - ${title} (${year}).ia.mp4`,
  )}`,
})

const EPISODES: DemoEpisode[] = [
  supermanEpisode(1, 1, 1941, 'The Mad Scientist', 620.81, 'A mad scientist threatens Metropolis with his Electrothanasia Ray.'),
  supermanEpisode(2, 1, 1941, 'The Mechanical Monsters', 611.34, 'Giant flying robots loot the city on behalf of their reclusive inventor.'),
  {
    ...supermanEpisode(3, 2, 1942, 'Billion Dollar Limited', 512.98, 'Bandits target a train carrying a billion dollars in gold.'),
    progress: 0.2,
    lastViewedDaysAgo: 2,
  },
  supermanEpisode(4, 2, 1942, 'The Arctic Giant', 513.74, 'A frozen prehistoric monster thaws out on display in Metropolis.'),
  supermanEpisode(5, 2, 1942, 'The Bulleteers', 480.1, 'A gang in a rocket-shaped car holds the city to ransom.'),
  supermanEpisode(6, 2, 1942, 'The Magnetic Telescope', 453.37, "A scientist's telescope pulls a comet straight toward the city."),
  {
    ratingKey: 'demo-stooges-disorder-in-the-court',
    show: SHOWS[1],
    season: 1,
    index: 1,
    title: 'Disorder in the Court',
    year: 1936,
    summary: 'Three musicians called as witnesses in a murder trial turn the courtroom upside down.',
    durationSec: 996.62,
    stream: `${ARCHIVE}/disorder_in_the_court/disorder_in_the_court.mp4`,
    thumb: `${COMMONS}/7/7f/Lobby36disordercourt.jpg/500px-Lobby36disordercourt.jpg`,
  },
  {
    ratingKey: 'demo-stooges-brideless-groom',
    show: SHOWS[1],
    season: 2,
    index: 1,
    title: 'Brideless Groom',
    year: 1947,
    summary: 'Shemp must marry by 6 p.m. to inherit half a million dollars, if only someone will say yes.',
    durationSec: 998.86,
    stream: `${ARCHIVE}/brideless_groom/brideless_groom.mp4`,
    thumb: 'https://upload.wikimedia.org/wikipedia/commons/b/bb/Bridelessgroom_1sht.jpg',
  },
  {
    ratingKey: 'demo-stooges-sing-a-song-of-six-pants',
    show: SHOWS[1],
    season: 2,
    index: 2,
    title: 'Sing a Song of Six Pants',
    year: 1947,
    summary: 'Three struggling tailors try to collect the reward on a bank robber who walks into their shop.',
    durationSec: 1017.53,
    stream: `${ARCHIVE}/sing_a_song_of_six_pants/sing_a_song_of_six_pants.mp4`,
  },
  {
    ratingKey: 'demo-stooges-malice-in-the-palace',
    show: SHOWS[1],
    season: 3,
    index: 1,
    title: 'Malice in the Palace',
    year: 1949,
    summary: 'Restaurant workers set out to recover a stolen diamond from the Emir of Shmow.',
    durationSec: 945.17,
    stream: `${ARCHIVE}/malice_in_the_palace/malice_in_the_palace.mp4`,
    thumb: `${COMMONS}/a/af/Malice_In_The_Palace.jpg/500px-Malice_In_The_Palace.jpg`,
  },
]

function episodeToMetadatum(e: DemoEpisode): Metadatum {
  const duration = Math.round(e.durationSec * 1000)
  return {
    ratingKey: e.ratingKey,
    key: `/library/metadata/${e.ratingKey}`,
    guid: `paizlee-demo://episode/${e.ratingKey}`,
    type: 'episode',
    title: e.title,
    year: e.year,
    summary: e.summary,
    studio: e.show.studio,
    contentRating: e.show.contentRating,
    duration,
    thumb: e.thumb ?? e.show.thumb,
    art: e.show.thumb,
    addedAt: addedDaysAgo(e.show.addedDaysAgo),
    index: e.index,
    parentIndex: e.season,
    grandparentRatingKey: e.show.ratingKey,
    grandparentTitle: e.show.title,
    grandparentThumb: e.show.thumb,
    grandparentArt: e.show.thumb,
    Media: media(e.stream, duration),
    viewOffset: e.progress ? Math.round(duration * e.progress) : undefined,
    lastViewedAt: e.lastViewedDaysAgo !== undefined ? addedDaysAgo(e.lastViewedDaysAgo) : undefined,
  }
}

export const DEMO_MOVIES: Metadatum[] = MOVIES.map(toMetadatum)
export const DEMO_SHOWS: Metadatum[] = SHOWS.map(toMetadatum)
export const DEMO_EPISODES: Metadatum[] = EPISODES.map(episodeToMetadatum)

/** User-Agent sent with demo artwork requests; Wikimedia rejects generic HTTP-library agents. */
export const DEMO_IMAGE_HEADERS: Record<string, string> = {
  'User-Agent': 'PaizleeStream/1.0 (Android TV; Bring-Your-Own-Server media player)',
}
