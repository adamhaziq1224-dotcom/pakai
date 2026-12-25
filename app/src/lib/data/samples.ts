import { OCCASIONS, STYLES, T } from '../i18n'
import type { LibraryLook, TrendLook } from './library'
import { SAMPLE_GARMENTS, sampleId } from './garments'

const TITLES = [
  ['Sunday stroll', 'Coffee run', 'Market morning', 'Easy weekend', 'City break'],
  ['Studio hours', 'Desk to dinner', 'Creative office', 'Client lunch', 'Friday meeting'],
  ['Side streets', 'After class', 'City layers', 'Gallery walk', 'Downtown'],
  ['Late supper', 'Date night', 'Evening plans', 'Rooftop dinner', 'After dark'],
]
const TOPS = [[0, 9, 11, 12, 3], [11, 0, 12, 10, 3], [9, 0, 10, 11, 12], [10, 12, 3, 11, 0]]
const BOTTOMS = [[1, 13, 14, 15, 16], [4, 16, 13, 1, 15], [14, 1, 13, 16, 4], [16, 15, 4, 13, 1]]
const SHOES = [[2, 18, 19, 17, 5], [5, 17, 20, 2, 5], [18, 19, 2, 20, 18], [17, 20, 5, 17, 20]]

const OCCASION = [3, 2, 1, 0], DIRECTION = [5, 3, 2, 0]
const tagOf = (ids: string[]) => SAMPLE_GARMENTS.find(g => ids.includes(g.id) && g.tag)?.tag ?? 0

/** 100 outfits made from the 25 starter clothes. They fill the library until a clothing catalogue is published. */
export const SAMPLE_LOOKS: LibraryLook[] = Array.from({ length: 100 }, (_, id) => {
  const s = id % 4, n = Math.floor(id / 4), a = n % 5, b = Math.floor(n / 5)
  const layer = s === 2 ? [22] : s === 3 ? [6] : []
  const ids = [TOPS[s][a], BOTTOMS[s][b], SHOES[s][(a + b) % 5], ...layer, [7, 8, 23, 24][(a + b * 2 + s) % 4]].map(sampleId), number = ' · ' + String(id + 1).padStart(2, '0')
  return { library: `sample-${id + 1}`, ids, style: s, direction: DIRECTION[s], directionId: DIRECTION[s], occasionIndex: OCCASION[s], occasionId: OCCASION[s], occasion: OCCASIONS[OCCASION[s]], tag: tagOf(ids), name: T(TITLES[s][a] + number, STYLES[s].ms + number) }
})

const SOURCES = [
  { title: 'Who What Wear', url: 'https://www.whowhatwear.com/fashion/celebrity-style/red-ballet-flats-trend-sofia-richie-grainge' },
  { title: 'ELLE', url: 'https://www.elle.com.au/fashion/fashion-news/wrong-shoe-theory-28926/' },
  { title: 'Who What Wear', url: 'https://www.whowhatwear.com/fashion/outfit-ideas/gen-z-outfit-ideas-spring-2026' },
  { title: 'Vogue', url: 'https://www.vogue.com/fashion-shows/spring-2025-ready-to-wear/jane-wade' },
]
const trendRows: [string, string, number, number[], number][] = [
  ['Red flats & denim', 'Denim & kasut merah', 0, [0, 1, 17, 7], 0],
  ['Skirt & sneakers', 'Skirt & sneakers', 2, [10, 16, 18, 24], 1],
  ['Butter yellow', 'Kuning lembut', 0, [12, 15, 2, 24], 2],
  ['Office siren', 'Gaya pejabat', 1, [0, 16, 5, 8], 3],
  ['Leather after dark', 'Jaket kulit malam', 3, [11, 1, 20, 6, 7], 2],
  ['Tailored contrast', 'Kontras formal', 1, [11, 4, 19, 23], 1],
  ['Red accent', 'Aksen merah', 3, [10, 1, 17, 6, 7], 0],
  ['Sporty pleats', 'Lipatan sporty', 2, [9, 15, 2, 8], 1],
  ['Tailoring & trainers', 'Seluar formal & sneakers', 1, [11, 4, 18, 8], 1],
  ['Leather layers', 'Lapisan kulit', 3, [11, 1, 5, 6, 8], 2],
  ['Suit trousers, running shoes', 'Seluar formal & kasut lari', 1, [0, 4, 19, 8], 1],
]
/** Curated looks inspired by published trend articles, made from the starter clothes. They carry no live popularity data. */
export const SAMPLE_TRENDS: TrendLook[] = trendRows.map(([en, ms, style, pieces, source], i) => {
  const ids = pieces.map(sampleId)
  return {
    library: `popular-${i + 1}`, trendId: `popular-${i + 1}`, ids, style, direction: DIRECTION[style], directionId: DIRECTION[style], occasionIndex: OCCASION[style], occasionId: OCCASION[style], tag: tagOf(ids), name: T(en, ms),
    trend: { platform: source % 2 ? 'TikTok' : 'Instagram', link: { title: SOURCES[source].title, publisher: '', url: SOURCES[source].url, date: null, checked: null } },
  }
})
