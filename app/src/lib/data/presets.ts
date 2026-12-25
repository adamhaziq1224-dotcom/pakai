import { OCCASIONS, T } from '../i18n'
import type { LibraryLook } from './library'

/**
 * Outfits that come with the app. They live in the Outfit Library and are never part of My wardrobe.
 * IDs starting with s are the 25 preset clothes. IDs starting with ps are from PAKAI Studio 320.
 */
const preset = (id: string, ids: string[], style: number, direction: number, occasion: number, tag: 0 | 1 | 2, text: string[]): LibraryLook => ({
  library: 'preset-' + id, ids, style, direction, directionId: direction, occasionIndex: occasion, occasionId: occasion, occasion: OCCASIONS[occasion], tag,
  name: T(text[0], text[1]), why: T(text[2], text[3]), tip: T(text[4], text[5]),
})
export const PRESETS: LibraryLook[] = [
  preset('soft-knit', ['s3', 's13', 'ps-MS001', 's8'], 0, 1, 3, 1, ['Soft Knit & Sand', 'Rajutan Krim', 'Cream trousers pick up the warm tones of the knit. White sneakers keep it light, and dark sunglasses add contrast.', 'Seluar krim sepadan dengan tona hangat rajutan. Sneakers putih nampak ringan dan cermin mata gelap memberi kontras.', 'Tuck just the front edge of the sweater into the waistband.', 'Selitkan bahagian depan baju ke dalam seluar.']),
  preset('off-duty', ['s0', 's1', 'ps-WS001', 's7'], 0, 0, 3, 2, ['Off-Duty Denim', 'Denim Santai', 'The fine stripes echo the blue denim. White sneakers keep the wide legs feeling easy, and the wine tote gives the look a rich accent.', 'Jalur halus senada dengan denim biru. Sneakers putih dan beg merah hati melengkapkan gaya ini.', 'Leave the shirt open over a plain white top.', 'Pakai kemeja terbuka di atas baju putih kosong.']),
  preset('sage-espresso', ['s11', 's4', 's5', 's8'], 1, 0, 1, 0, ['Sage & Espresso', 'Hijau & Kopi', 'A relaxed sage shirt softens the sharp crease of the trousers. Brown loafers carry the same tone down to the shoes.', 'Kemeja hijau lembut mengimbangi potongan seluar formal. Loafer coklat melengkapkan padanan.', 'Undo the top button and keep the hem just above the loafers.', 'Buka butang atas dan pastikan hujung seluar di atas kasut.']),
  preset('red-olive', ['s9', 'ps-MP008', 'ps-MS001', 's22'], 2, 2, 3, 1, ['Red & Olive', 'Merah & Zaitun', 'A plain red tee stands out against olive cargo pants. The denim jacket ties both together.', 'T merah menyerlah dengan seluar kargo zaitun. Jaket denim menyatukan kedua-duanya.', 'Leave the jacket open to show the tee.', 'Biarkan jaket terbuka untuk menyerlahkan baju.']),
  preset('garden-denim', ['s11', 's13', 's18', 's22'], 0, 0, 1, 0, ['Garden Denim', 'Denim Taman', 'Sage and green sit close together, while ivory trousers keep the outfit bright under the denim jacket.', 'Hijau lembut dan hijau tua senada, manakala seluar krim menceriakan gaya di bawah jaket denim.', 'Let the shirt hem show below the jacket.', 'Biarkan hujung kemeja kelihatan di bawah jaket.']),
  preset('double-denim', ['s0', 's1', 'ps-WS001', 's22'], 0, 5, 1, 2, ['Double Denim', 'Denim Berganda', 'A denim jacket and wide jeans in close blues, with a striped shirt to break them up.', 'Jaket denim dan jeans lebar dalam biru senada, dengan kemeja berjalur sebagai pemisah.', 'Roll the jacket sleeves once.', 'Lipat lengan jaket sekali.']),
  preset('evening-biker', ['s10', 's16', 's20', 's6'], 3, 0, 0, 2, ['Evening Biker', 'Biker Malam', 'A soft lilac cardigan and a flowing navy skirt balance the sharp leather jacket.', 'Kardigan ungu lembut dan skirt biru gelap mengimbangi jaket kulit.', 'Keep the jacket open so the cardigan shows.', 'Biarkan jaket terbuka supaya kardigan kelihatan.']),
  preset('golden-hour', ['s12', 's16', 's17', 's24'], 3, 3, 0, 2, ['Golden Hour', 'Senja Emas', 'Butter yellow brightens the dark navy skirt. A blush bag and red flats bring warmth to the outfit.', 'Kuning lembut menyerlahkan skirt biru gelap. Beg merah jambu dan kasut merah menambah seri.', 'Tuck in the blouse to show the skirt’s high waist.', 'Selitkan blaus untuk menonjolkan pinggang skirt.']),
]
