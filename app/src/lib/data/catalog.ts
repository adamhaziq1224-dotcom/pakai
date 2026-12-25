import { T } from '../i18n'
import type { Category, Text } from '../types'

export interface CatalogItem {
  id: number
  name: Text
  store: string
  /** Matches garments that already fill this role. */
  owned: RegExp
  reason: Text
  type: Category
  styles: number[]
  gender: 'male' | 'female' | 'unisex'
}
const row = (id: number, en: string, ms: string, store: string, owned: RegExp, why: string, sebab: string, type: Category, styles: number[], gender: CatalogItem['gender'] = 'unisex'): CatalogItem =>
  ({ id, name: T(en, ms), store, owned, reason: T(why, sebab), type, styles, gender })

/** Illustrated ideas. The stores are places to search, with no stock or price claims. */
export const CATALOG: CatalogItem[] = [
  row(0, 'White crew-neck tee', 'T-shirt putih', 'UNIQLO', /white.*(tee|shirt)|t-shirt putih|baju putih/i, 'Layer it under an open shirt for a simple base.', 'Pakai di bawah kemeja terbuka.', 0, [0, 2]),
  row(1, 'Cognac leather belt', 'Tali pinggang kulit', 'Mango', /belt|tali pinggang/i, 'Add definition at the waist with warm brown leather.', 'Tonjolkan pinggang dengan kulit coklat.', 4, [0, 1, 3]),
  row(2, 'Tan sandals', 'Sandal perang', 'ZALORA', /sandal/i, 'Swap closed shoes for an airy pair on hot days.', 'Pilih sandal pada hari panas.', 2, [0], 'female'),
  row(3, 'Charcoal blazer', 'Blazer kelabu', 'H&M', /blazer/i, 'Give a casual top a more structured silhouette.', 'Padankan dengan baju santai untuk gaya kemas.', 3, [1, 3]),
  row(4, 'Woven straw tote', 'Beg anyaman', 'Mango', /straw|woven|anyaman/i, 'Add a light woven texture to a warm-weather outfit.', 'Tambah tekstur anyaman untuk gaya musim panas.', 4, [0], 'female'),
  row(5, 'Gold hoop earrings', 'Anting gelung emas', 'ZALORA', /hoop|earring|anting/i, 'Frame the face with a small touch of gold.', 'Serikan wajah dengan sentuhan emas.', 4, [1, 3], 'female'),
  row(6, 'Burgundy silk scarf', 'Selendang sutera', 'Mango', /scarf|selendang/i, 'Tie it around a bag handle for a wine-colored accent.', 'Ikat pada pemegang beg sebagai aksen merah.', 4, [1, 3], 'female'),
  row(7, 'Oatmeal wool coat', 'Kot bulu krim', 'UNIQLO', /wool coat|kot bulu/i, 'Layer a long neutral coat over your look on cold days.', 'Pakai kot panjang pada hari sejuk.', 3, [0, 1, 3]),
  row(8, 'Ivory baseball cap', 'Topi krim', 'H&M', /cap\b|topi/i, 'Finish a relaxed outfit with a light neutral cap.', 'Lengkapkan gaya santai dengan topi cerah.', 4, [0, 2]),
]
