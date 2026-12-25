import { T } from './i18n'
import type { Text } from './types'

export const rgb = (h: string) => (h.slice(1).match(/../g) ?? ['99', '99', '99']).map(s => parseInt(s, 16))
export const hex = (v: number[]) => '#' + v.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')
export const mix = (c: string, b: string, f: number) => hex(rgb(c).map((v, i) => v * (1 - f) + rgb(b)[i] * f))
export const distance = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]))
export const isHex = (value: string) => /^#[0-9a-f]{6}$/i.test(value)

export interface Hsl { h: number; s: number; l: number }
export function hsl(color: string): Hsl {
  const [r, g, b] = rgb(color).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l }
}
/** Chroma decides neutrality, since very light and very dark colors can report a high saturation. */
export const isNeutral = (color: string) => Math.max(...rgb(color)) - Math.min(...rgb(color)) < 38
const isEarth = ({ h, s, l }: Hsl) => h >= 12 && h <= 95 && s < .68 && l > .12 && l < .82
const isPastel = ({ s, l }: Hsl) => l > .72 && s > .2
const gap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b))

export type Scheme = 'monochromatic' | 'complementary' | 'analogous' | 'neutral' | 'tonal' | 'earth' | 'pastel' | 'contrast' | 'mixed'
export const SCHEMES: Record<Scheme, Text> = {
  monochromatic: T('Monochromatic', 'Monokromatik'), complementary: T('Complementary', 'Warna bertentangan'), analogous: T('Analogous', 'Warna berjiran'), neutral: T('Neutral', 'Neutral'), tonal: T('Tonal', 'Senada'),
  earth: T('Earth tones', 'Tona tanah'), pastel: T('Pastel', 'Pastel'), contrast: T('High contrast', 'Kontras tinggi'), mixed: T('Mixed colors', 'Warna campuran'),
}
/** Names the color system an outfit follows and scores how well it holds together, 0 to 100. */
export function colorScheme(colors: string[]): { scheme: Scheme; score: number } {
  const all = colors.map(hsl), bold = colors.filter(c => !isNeutral(c)).map(hsl), light = all.map(c => c.l), range = Math.max(...light) - Math.min(...light)
  if (!colors.length) return { scheme: 'neutral', score: 0 }
  if (!bold.length) return range > .6 ? { scheme: 'contrast', score: 92 } : { scheme: 'neutral', score: 90 }
  const gaps = bold.flatMap((a, i) => bold.slice(i + 1).map(b => gap(a.h, b.h))), widest = Math.max(0, ...gaps)
  if (bold.length >= 2 && bold.every(isPastel)) return { scheme: 'pastel', score: widest > 150 ? 82 : 88 }
  if (bold.every(isEarth)) return { scheme: 'earth', score: 91 }
  if (bold.length === 1) return range > .55 ? { scheme: 'contrast', score: 93 } : { scheme: 'neutral', score: 89 }
  if (widest <= 14) return { scheme: 'monochromatic', score: range > .2 ? 94 : 84 }
  if (widest <= 28) return { scheme: 'tonal', score: 91 }
  if (widest <= 60) return { scheme: 'analogous', score: 86 }
  const middling = gaps.filter(g => g > 60 && g < 140).length
  if (!middling) return { scheme: 'complementary', score: 84 }
  // Several strong hues that are neither related nor opposite. Soft colors clash less.
  const strength = bold.reduce((n, c) => n + c.s * (1 - Math.abs(2 * c.l - 1)), 0) / bold.length
  return { scheme: 'mixed', score: Math.max(20, Math.round(78 - middling * 9 - strength * 40)) }
}
/** A plain family name, used for favorite colors. */
export const FAMILIES: { key: string; name: Text; hex: string }[] = [
  { key: 'black', name: T('Black', 'Hitam'), hex: '#242124' }, { key: 'white', name: T('White & cream', 'Putih & krim'), hex: '#f3ece0' }, { key: 'grey', name: T('Grey', 'Kelabu'), hex: '#8c8c90' }, { key: 'brown', name: T('Brown & beige', 'Coklat & beige'), hex: '#9a6f4c' },
  { key: 'red', name: T('Red', 'Merah'), hex: '#b32430' }, { key: 'orange', name: T('Orange', 'Jingga'), hex: '#db6b22' }, { key: 'yellow', name: T('Yellow', 'Kuning'), hex: '#efc84a' }, { key: 'green', name: T('Green', 'Hijau'), hex: '#4f7a4d' },
  { key: 'blue', name: T('Blue', 'Biru'), hex: '#3f6ca8' }, { key: 'purple', name: T('Purple', 'Ungu'), hex: '#8a5fa6' }, { key: 'pink', name: T('Pink', 'Merah jambu'), hex: '#e6a0b4' },
]
export function family(color: string): string {
  const { h, s, l } = hsl(color)
  if (l < .15) return 'black'
  if (isNeutral(color)) return l > .8 ? 'white' : l < .24 ? 'black' : 'grey'
  if (h >= 12 && h < 65 && l > .8 && s < .75) return 'white'
  if (h >= 8 && h < 55 && (s < .6 || l < .36)) return 'brown'
  if (h >= 330 || h < 12) return l > .66 ? 'pink' : h > 300 && h < 345 ? 'pink' : 'red'
  return h < 40 ? 'orange' : h < 68 ? 'yellow' : h < 170 ? 'green' : h < 255 ? 'blue' : h < 295 ? 'purple' : 'pink'
}
