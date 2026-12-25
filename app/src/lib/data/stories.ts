import { T } from '../i18n'
import type { OutfitInput } from '../types'
import { sampleId } from './garments'

/** The four starter outfits. Each has a wide photo of a model wearing it. */
const story = (pic: number, pieces: number[], style: number, text: string[]): OutfitInput => ({
  pic, style, ids: pieces.map(sampleId), name: T(text[0], text[1]), occasion: T(text[2], text[3]), why: T(text[4], text[5]), tip: T(text[6], text[7]),
})
export const STORIES: OutfitInput[] = [
  story(0, [0, 1, 2, 7], 0, ['Off-Duty Denim', 'Denim Santai', 'Smart Casual · Casual Day', 'Santai Kemas · Hujung Minggu', 'The fine stripes echo the blue denim. Light sneakers keep the wide legs feeling easy, and the wine tote gives the look a rich accent.', 'Jalur halus senada dengan denim biru. Sneakers cerah dan beg merah hati melengkapkan gaya ini.', 'Leave the shirt open over a white tee and roll the sleeves twice.', 'Pakai kemeja terbuka di atas baju putih dan lipat lengan dua kali.']),
  story(1, [3, 13, 2, 8], 0, ['Soft Knit & Sand', 'Rajutan Krim', 'Minimal · Weekend', 'Minimal · Hujung Minggu', 'Cream trousers pick up the warm tones of the knit. Dark sunglasses give this soft palette a clear focal point.', 'Seluar krim sepadan dengan tona hangat rajutan. Cermin mata gelap memberi kontras.', 'Tuck just the front edge of the sweater into the waistband.', 'Selitkan bahagian depan baju ke dalam seluar.']),
  story(2, [11, 4, 5, 8], 1, ['Sage & Espresso', 'Hijau & Kopi', 'Smart Casual · Campus', 'Santai Kemas · Kampus', 'A relaxed sage shirt softens the sharp crease of the trousers. Brown loafers carry the same tone down to the shoes.', 'Kemeja hijau lembut mengimbangi potongan seluar formal. Loafer coklat melengkapkan padanan.', 'Undo the top button and keep the hem just above the loafers.', 'Buka butang atas dan pastikan hujung seluar di atas kasut.']),
  story(3, [12, 16, 17, 24], 3, ['Golden Hour', 'Senja Emas', 'Modern Classic · Dinner', 'Klasik Moden · Makan Malam', 'Butter yellow brightens the dark navy skirt. A blush bag and red flats bring warmth to the outfit.', 'Kuning lembut menyerlahkan skirt biru gelap. Beg merah jambu dan kasut merah menambah seri.', 'Tuck in the blouse to show the skirt’s high waist.', 'Selitkan blaus untuk menonjolkan pinggang skirt.']),
]
