import { T } from '../i18n'

/** Palette slots correspond to top, bottom, shoes and accent. */
const rows = [
  ['Coastal', 'Pesisir', 'aec5df', '385479', 'f0e6d6', '702638'],
  ['Botanical', 'Botani', '9fae8e', '344630', '36634b', 'c79962'],
  ['Rose milk', 'Mawar', 'bba4cb', 'efb8bc', 'ceb4dc', 'eeb5b4'],
  ['Citrus', 'Sitrus', 'f6da89', 'ede2ce', 'ae2729', 'db671c'],
  ['Cherry', 'Ceri', 'b71b24', '242d4b', 'af2829', '741726'],
  ['Latte', 'Kopi', 'e7d6b7', '50372c', '633929', 'c49464'],
  ['Twilight', 'Senja', 'ad92bd', '232e49', '201f23', 'ebadac'],
  ['Terracotta', 'Tanah', 'b21e22', 'e8ddcc', '5d362b', 'de6c22'],
]
export const PALETTES = rows.map(([en, ms, ...tones]) => ({ name: T(en, ms), tones: tones.map(c => '#' + c) }))
