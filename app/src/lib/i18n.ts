import type { Lang, Text } from './types'

export const T = (en: string, ms: string): Text => ({ en, ms })
export const same = (value: string): Text => ({ en: value, ms: value })
export const list = (en: string[], ms: string[]): Text[] => en.map((value, i) => T(value, ms[i]))
export const pick = (text: Text, lang: Lang) => text[lang]

export const CATEGORIES = list(['Tops', 'Bottoms', 'Shoes', 'Outerwear', 'Extras'], ['Baju', 'Bawahan', 'Kasut', 'Jaket', 'Aksesori'])
export const STYLES = list(['Casual', 'Work', 'Streetwear', 'Dinner'], ['Santai', 'Kerja', 'Jalanan', 'Makan malam'])
export const TABS = list(['Home', 'Wardrobe', 'Pakai AI', 'Upload', 'Saved'], ['Utama', 'Almari', 'Pakai AI', 'Muat naik', 'Disimpan'])
export const AI_TABS = list(['Outfit', 'Palette', 'Styling'], ['Gaya', 'Palet', 'Tetapan'])
export const SOURCES = list(['My wardrobe', 'Outfit Library'], ['Almari saya', 'Koleksi Gaya'])
export const TAGS = list(['Male & Female', 'Male', 'Female'], ['Lelaki & Wanita', 'Lelaki', 'Wanita'])
export const SECTIONS = list(['My Wardrobe', 'My Outfit Suggestions', 'Popular Outfit', 'Shop the Look'], ['Almari Saya', 'Cadangan Gaya Saya', 'Gaya Popular', 'Beli Gaya Ini'])

export const OCCASIONS = list(
  ['Dinner', 'Class & Campus', 'Office & Pitch', 'Casual Day', 'Date Night', 'Festive & Open House', 'Active & Errands'],
  ['Makan malam', 'Kelas & kampus', 'Pejabat & pembentangan', 'Hari santai', 'Janji temu', 'Perayaan & rumah terbuka', 'Aktif & urusan'])
export const DIRECTIONS = list(
  ['Smart Casual', 'Minimalist', 'Streetwear', 'Classic Tailored', 'Modest Chic', 'Relaxed Comfort'],
  ['Santai kemas', 'Minimalis', 'Gaya jalanan', 'Klasik formal', 'Sopan bergaya', 'Santai selesa'])
export const UPGRADES = list(['My Closet Only', '+ Upgrade Piece'], ['Almari saya sahaja', '+ Tambah item'])
export const RULES = list(['Palette', 'Tonal', 'Contrast'], ['Palet', 'Senada', 'Kontras'])
export const RULE_HELP = list(
  ['Find the closest pieces for all four colors.', 'Use lighter and darker shades of the top color.', 'Pair the top with neutrals and an opposite accent.'],
  ['Cari item paling hampir bagi setiap warna.', 'Gunakan tona cerah dan gelap warna baju.', 'Gabungkan baju dengan warna neutral dan aksen bertentangan.'])
export const WEATHER = list(['Mild', 'Hot', 'Cool', 'Rain'], ['Sederhana', 'Panas', 'Sejuk', 'Hujan'])
export const FOOTWEAR = list(['Any', 'Sneakers', 'Dressy'], ['Semua', 'Sneakers', 'Kemas'])
export const TOGGLE = list(['Off', 'On'], ['Tanpa', 'Dengan'])
export const TONES = list(['Top', 'Bottom', 'Shoes', 'Accent'], ['Baju', 'Bawah', 'Kasut', 'Aksen'])
export const DIRECTION_TIPS = list([
  'Roll the cuffs once and keep the hem neat.', 'Keep accessories simple so the colors stand out.', 'Let one oversized piece set the silhouette.',
  'Match the belt to the shoes for a polished finish.', 'Choose a longer hem and check coverage while seated.', 'Leave a little room through the shoulders and waist.',
], [
  'Lipat lengan sekali untuk gaya kemas.', 'Pilih aksesori ringkas untuk menyerlahkan warna.', 'Pilih satu item bersaiz besar.',
  'Padankan tali pinggang dengan kasut.', 'Pilih potongan labuh dan semak ketika duduk.', 'Pilih potongan selesa di bahu dan pinggang.',
])
