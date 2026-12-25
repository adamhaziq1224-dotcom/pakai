import { EMPTY_LABELS, type Fit, type Group, type Labels, type Material, type Pattern } from '../labels'
import type { Tag } from '../types'

/** Hand-checked labels for the 25 illustrated sample pieces. They are not AI results. */
type Row = [Group, Tag, Material | null, Pattern, Fit | null, number, number[], number[], number[]]
const rows: Row[] = [
  [0, 0, 'Cotton', 'Striped', 'Oversized', 5, [1, 3, 6], [1, 2, 3], [0, 1]],
  [1, 0, 'Denim', 'Plain', 'Wide or flared', 3, [0, 1, 2, 7, 12], [1, 3], [0, 2]],
  [2, 0, 'Leather', 'Color block', null, 3, [0, 1, 3, 7, 9, 12], [1, 3, 6], [0, 1, 2]],
  [0, 0, 'Knit', 'Textured', 'Relaxed', 4, [3, 4, 12, 6], [1, 3, 4], [0, 2]],
  [1, 0, 'Wool', 'Plain', 'Tailored', 7, [1, 5, 4, 3], [0, 2, 4], [0, 2, 3]],
  [2, 0, 'Leather', 'Plain', null, 7, [1, 4, 5, 3], [0, 2, 4, 5], [0, 2]],
  [3, 0, 'Leather', 'Plain', 'Regular', 4, [2, 7, 5], [0, 4, 3], [0, 2]],
  [4, 2, 'Leather', 'Plain', null, 6, [1, 4, 5, 13], [0, 2, 4, 5, 1], [0, 1, 2]],
  [4, 1, 'Synthetic', 'Other print', null, 4, [0, 1, 3, 2], [1, 2, 3, 6], [0, 1]],
  [0, 0, 'Cotton', 'Plain', 'Regular', 2, [0, 2, 9, 12], [1, 3, 6], [0, 1]],
  [0, 0, 'Knit', 'Plain', 'Relaxed', 5, [6, 1, 12, 10], [0, 1, 4], [0, 2]],
  [0, 0, 'Cotton', 'Plain', 'Relaxed', 5, [1, 3, 10], [1, 2, 3, 5], [0, 1]],
  [0, 0, 'Linen', 'Plain', 'Regular', 6, [1, 4, 5, 10], [0, 2, 4, 5], [0, 1]],
  [1, 0, 'Cotton', 'Plain', 'Tailored', 6, [1, 3, 4, 10, 12], [1, 2, 3, 5], [0, 1]],
  [1, 0, 'Cotton', 'Plain', 'Relaxed', 2, [2, 0, 8, 9], [1, 3, 6], [0, 2]],
  [1, 2, 'Satin', 'Plain', 'Wide or flared', 6, [1, 6, 13], [0, 4, 5], [0, 1]],
  [1, 2, 'Cotton', 'Plain', 'Wide or flared', 6, [1, 4, 5, 10], [0, 2, 4, 5, 1], [0, 1]],
  [2, 2, 'Leather', 'Plain', null, 6, [1, 4, 10], [0, 2, 4, 5], [0, 1]],
  [2, 0, 'Suede', 'Plain', null, 3, [0, 2, 7, 9], [1, 3, 6], [0, 1, 2]],
  [2, 0, 'Synthetic', 'Plain', null, 2, [0, 6, 9, 12], [1, 3, 6], [0, 1]],
  [2, 0, 'Leather', 'Plain', null, 5, [5, 7, 2], [0, 3, 4], [0, 2, 3]],
  [3, 0, 'Cotton', 'Plain', 'Relaxed', 7, [4, 5, 1, 10], [0, 1, 2, 4], [0, 2, 3]],
  [3, 0, 'Denim', 'Plain', 'Regular', 3, [0, 2, 7, 12], [1, 3], [0, 2]],
  [4, 0, 'Leather', 'Plain', null, 4, [0, 2, 8], [1, 3, 4], [0, 1]],
  [4, 2, 'Leather', 'Plain', null, 5, [1, 6, 10], [0, 3, 4, 5], [0, 1]],
]
/** Women's designs by cut and construction: flared high-waist jeans, gathered blouse, cropped cardigan, skirts, ballet flats, pastel trainers, heeled boots, belted flared trench and handbags. */
const WOMEN = new Set([1, 19, 21, 7, 10, 12, 15, 16, 17, 20, 23, 24])
/** Pieces without full coverage: short sleeves, and skirts above the ankle. */
const NOT_MODEST = new Set([9, 12, 15, 16])
const KINDS = ['Shirt', 'Jeans', 'Sneakers', 'Knit top', 'Tailored trousers', 'Loafers', 'Leather jacket', 'Tote bag', 'Sunglasses', 'T-shirt', 'Cardigan', 'Shirt', 'Blouse', 'Wide trousers', 'Cargo pants', 'Mini skirt', 'Midi skirt', 'Flats', 'Sneakers', 'Running shoes', 'Heeled boots', 'Trench coat', 'Denim jacket', 'Shoulder bag', 'Handbag']
export const SAMPLE_LABELS: Labels[] = rows.map(([group, , material, pattern, fit, formality, aesthetics, occasions, weather], i) =>
  ({ ...EMPTY_LABELS, group, audience: WOMEN.has(i) ? 2 as const : 0 as const, subtype: { en: KINDS[i], ms: KINDS[i] }, modest: !NOT_MODEST.has(i), material, pattern, fit, formality, aesthetics, occasions, weather, by: 'catalog' }))
