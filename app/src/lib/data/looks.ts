import { STYLES, T } from '../i18n'
import type { OutfitInput } from '../types'
import { sampleId } from './garments'

const TITLES = [
  ['Sunday stroll', 'Coffee run', 'Market morning', 'Easy weekend', 'City break'],
  ['Studio hours', 'Desk to dinner', 'Creative office', 'Client lunch', 'Friday meeting'],
  ['Side streets', 'After class', 'City layers', 'Gallery walk', 'Downtown'],
  ['Late supper', 'Date night', 'Evening plans', 'Rooftop dinner', 'After dark'],
]
const TOPS = [[0, 9, 11, 12, 3], [11, 0, 12, 10, 3], [9, 0, 10, 11, 12], [10, 12, 3, 11, 0]]
const BOTTOMS = [[1, 13, 14, 15, 16], [4, 16, 13, 1, 15], [14, 1, 13, 16, 4], [16, 15, 4, 13, 1]]
const SHOES = [[2, 18, 19, 17, 5], [5, 17, 20, 2, 5], [18, 19, 2, 20, 18], [17, 20, 5, 17, 20]]

export type SampleLook = OutfitInput & { sample: number; name: NonNullable<OutfitInput['name']> }

/** 100 local examples, each made from a top, bottom, shoes and an accessory. */
export const SAMPLE_LOOKS: SampleLook[] = Array.from({ length: 100 }, (_, id) => {
  const s = id % 4, n = Math.floor(id / 4), a = n % 5, b = Math.floor(n / 5)
  const layer = s === 2 ? [22] : s === 3 ? [6] : []
  const pieces = [TOPS[s][a], BOTTOMS[s][b], SHOES[s][(a + b) % 5], ...layer, [7, 8, 23, 24][(a + b * 2 + s) % 4]]
  const number = ' · ' + String(id + 1).padStart(2, '0')
  return { sample: id, style: s, ids: pieces.map(sampleId), name: T(TITLES[s][a] + number, STYLES[s].ms + number) }
})

export const TREND_SOURCES = [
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
]
/** A curated selection. It carries no live popularity data. */
export const TRENDS = trendRows.map(([en, ms, style, pieces, source]) => ({
  name: T(en, ms), style, ids: pieces.map(sampleId), trend: { platform: source % 2 ? 'TikTok' : 'Instagram', source },
}))

const story = (pic: number, pieces: number[], style: number, text: string[]): OutfitInput => ({
  pic, style, ids: pieces.map(sampleId), name: T(text[0], text[1]), occasion: T(text[2], text[3]), why: T(text[4], text[5]), tip: T(text[6], text[7]),
})
export const STORIES: OutfitInput[] = [
  story(0, [0, 1, 2, 7], 0, ['Off-Duty Denim', 'Denim Santai', 'Smart Casual · Casual Day', 'Santai Kemas · Hujung Minggu', 'The fine stripes echo the blue denim. Light sneakers keep the wide legs feeling easy, and the wine tote gives the look a rich accent.', 'Jalur halus senada dengan denim biru. Sneakers cerah dan beg merah hati melengkapkan gaya ini.', 'Leave the shirt open over a white tee and roll the sleeves twice.', 'Pakai kemeja terbuka di atas baju putih dan lipat lengan dua kali.']),
  story(1, [3, 13, 2, 8], 0, ['Soft Knit & Sand', 'Rajutan Krim', 'Minimal · Weekend', 'Minimal · Hujung Minggu', 'Cream trousers pick up the warm tones of the knit. Dark sunglasses give this soft palette a clear focal point.', 'Seluar krim sepadan dengan tona hangat rajutan. Cermin mata gelap memberi kontras.', 'Tuck just the front edge of the sweater into the waistband.', 'Selitkan bahagian depan baju ke dalam seluar.']),
  story(2, [11, 4, 5, 8], 1, ['Sage & Espresso', 'Hijau & Kopi', 'Smart Casual · Campus', 'Santai Kemas · Kampus', 'A relaxed sage shirt softens the sharp crease of the trousers. Brown loafers carry the same tone down to the shoes.', 'Kemeja hijau lembut mengimbangi potongan seluar formal. Loafer coklat melengkapkan padanan.', 'Undo the top button and keep the hem just above the loafers.', 'Buka butang atas dan pastikan hujung seluar di atas kasut.']),
  story(3, [12, 16, 17, 24], 3, ['Golden Hour', 'Senja Emas', 'Modern Classic · Dinner', 'Klasik Moden · Makan Malam', 'Butter yellow brightens the dark navy skirt. A blush bag and red flats bring warmth to the outfit.', 'Kuning lembut menyerlahkan skirt biru gelap. Beg merah jambu dan kasut merah menambah seri.', 'Tuck in the blouse to show the skirt’s high waist.', 'Selitkan blaus untuk menonjolkan pinggang skirt.']),
]
