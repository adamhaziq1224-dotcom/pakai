import { T } from '../i18n'
import type { Category, Garment } from '../types'
import { SAMPLE_LABELS } from './sampleLabels'

const rows: [string, string, Category, string][] = [
  ['Striped shirt', 'Kemeja berjalur', 0, 'aec5df'],
  ['Wide-leg jeans', 'Jeans lebar', 1, '48668a'],
  ['Retro sneakers', 'Sneakers', 2, 'eae2d2'],
  ['Cable knit', 'Baju rajut', 0, 'e6d4b8'],
  ['Tailored pants', 'Seluar formal', 1, '51362b'],
  ['Loafers', 'Loafer', 2, '62382a'],
  ['Biker jacket', 'Jaket kulit', 3, '222123'],
  ['Wine tote', 'Beg merah', 4, '732334'],
  ['Sunglasses', 'Cermin mata', 4, '492e22'],
  ['Red tee', 'T merah', 0, 'b5161e'],
  ['Lilac cardigan', 'Kardigan ungu', 0, 'b69dc6'],
  ['Sage shirt', 'Kemeja hijau', 0, '98a88b'],
  ['Butter blouse', 'Blaus kuning', 0, 'f6db8a'],
  ['Ivory trousers', 'Seluar krim', 1, 'ede2cf'],
  ['Cargo pants', 'Seluar kargo', 1, '35412e'],
  ['Rose skirt', 'Skirt merah jambu', 1, 'eeb9bd'],
  ['Navy skirt', 'Skirt biru', 1, '222e4d'],
  ['Red flats', 'Kasut merah', 2, 'ab272c'],
  ['Green sneakers', 'Sneakers hijau', 2, '315d46'],
  ['Lilac trainers', 'Sneakers ungu', 2, 'ceb6dc'],
  ['Ankle boots', 'But hitam', 2, '242122'],
  ['Trench coat', 'Kot panjang', 3, 'c99d69'],
  ['Denim jacket', 'Jaket denim', 3, '487399'],
  ['Orange bag', 'Beg jingga', 4, 'db6518'],
  ['Pink tote', 'Beg merah jambu', 4, 'edb4b3'],
]

export const sampleId = (i: number) => 's' + i
/** Returns -1 for uploaded garments. */
export const sampleIndex = (id: string) => (/^s\d{1,2}$/.test(id) ? Number(id.slice(1)) : -1)

export const SAMPLE_GARMENTS: Garment[] = rows.map(([en, ms, type, color], i) => ({
  id: sampleId(i), name: T(en, ms), type, color: '#' + color, tag: SAMPLE_LABELS[i].audience ?? 0, sample: i, labels: SAMPLE_LABELS[i],
}))
