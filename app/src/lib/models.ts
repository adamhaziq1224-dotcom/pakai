/** The two approved AI-generated models: one man and one woman, the same on every page. */
import { distance } from './color'
import { PRESETS } from './data/presets'
import { T } from './i18n'
import { isFull, traits } from './labels'
import { lookKey } from './profile'
import type { Fashion, Garment, Text } from './types'

export const MODEL_PHOTOS: Record<Fashion, { photo: string; name: Text }> = {
  male: { photo: '/models/male-hd.webp', name: T('Soft Knit & Sand', 'Rajutan Krim') }, female: { photo: '/models/female-hd.webp', name: T('Off-Duty Denim', 'Denim Santai') },
}
/** A photo of a model wearing one exact outfit: its own file, a wide crop, or a place in the model's 4 by 3 sheet. */
export interface ModelPhoto { model: Fashion; ids: string[]; file?: string; crop?: number; shot?: number }
const ids = (name: string) => PRESETS.find(p => p.library === 'preset-' + name)!.ids
/**
 * Each entry was compared with the garment photos by eye, piece by piece. Leave a photo out when a piece differs.
 * Golden Hour has none: the photo shows a plain collared shirt, not the puff-sleeve blouse.
 */
const PHOTOS: ModelPhoto[] = [
  { model: 'male', ids: ids('soft-knit'), file: MODEL_PHOTOS.male.photo }, { model: 'male', ids: ids('sage-espresso'), crop: 2 }, { model: 'male', ids: ids('red-olive'), shot: 6 }, { model: 'male', ids: ids('garden-denim'), shot: 8 },
  { model: 'female', ids: ids('off-duty'), file: MODEL_PHOTOS.female.photo }, { model: 'female', ids: ids('double-denim'), shot: 7 }, { model: 'female', ids: ids('garden-denim'), shot: 8 }, { model: 'female', ids: ids('evening-biker'), shot: 9 },
]
/**
 * The photo of this exact outfit, found by its garment IDs and never by color.
 * An outfit with an extra purchase idea has none, because the model does not wear that piece.
 */
export const modelPhoto = (o: { ids: string[]; buy?: number[] }, model: Fashion): ModelPhoto | null => (o.buy?.length ? null : PHOTOS.find(p => p.model === model && lookKey(p.ids) === lookKey(o.ids)) ?? null)

type Layer = 'denim' | 'leather' | 'coat' | null
interface Shot { shot: number; top: string; bottom: string; skirt?: boolean; layer: Layer }
/** What each sheet photo shows. */
const BLUE = '#b4c3dc', CREAM = '#e6d9c0', SAGE = '#98a88b', RED = '#a8242c', LILAC = '#b69dc6', JEANS = '#4c6787', IVORY = '#e6dccb', DARK = '#33302f', NAVY = '#222e4d', OLIVE = '#5f6046'
export const SHOTS: Record<Fashion, Shot[]> = {
  // Photos 0, 3, 5 and 9 are left out: there the man carries a handbag, wears ballet flats, or wears a women's cardigan.
  male: [
    { shot: 1, top: CREAM, bottom: IVORY, layer: null }, { shot: 2, top: SAGE, bottom: '#3d2b25', layer: null }, { shot: 4, top: RED, bottom: JEANS, layer: null }, { shot: 6, top: RED, bottom: OLIVE, layer: 'denim' },
    { shot: 7, top: BLUE, bottom: JEANS, layer: 'denim' }, { shot: 8, top: SAGE, bottom: IVORY, layer: 'denim' }, { shot: 10, top: CREAM, bottom: JEANS, layer: 'leather' }, { shot: 11, top: '#f2f2f4', bottom: DARK, layer: 'coat' },
  ],
  female: [
    { shot: 0, top: BLUE, bottom: JEANS, layer: null }, { shot: 1, top: CREAM, bottom: IVORY, layer: null }, { shot: 2, top: SAGE, bottom: '#3d2b25', layer: null }, { shot: 3, top: '#f3e2a0', bottom: NAVY, skirt: true, layer: null },
    { shot: 4, top: RED, bottom: JEANS, layer: null }, { shot: 5, top: LILAC, bottom: NAVY, skirt: true, layer: null }, { shot: 6, top: RED, bottom: OLIVE, layer: 'denim' }, { shot: 7, top: BLUE, bottom: JEANS, layer: 'denim' },
    { shot: 8, top: SAGE, bottom: IVORY, layer: 'denim' }, { shot: 9, top: LILAC, bottom: NAVY, skirt: true, layer: 'leather' }, { shot: 10, top: CREAM, bottom: JEANS, layer: 'leather' }, { shot: 11, top: '#f2f2f4', bottom: DARK, layer: 'coat' },
  ],
}
const words = (g: Garment) => `${g.name.en} ${traits(g).subtype?.en ?? ''}`
/** The sheet photo that looks most like this outfit: layer and skirt first, then the colors of the top and bottoms. */
export function closestShot(pieces: Garment[], model: Fashion): number {
  const top = pieces.find(g => g.type === 0), bottom = pieces.find(g => g.type === 1), outer = pieces.find(g => g.type === 3), full = !!top && isFull(top), skirt = full || (!!bottom && /skirt/i.test(words(bottom)))
  const layer = outer ? /denim|trucker/i.test(words(outer)) ? 'denim' : /leather|biker|suede/i.test(words(outer)) ? 'leather' : /coat|trench|parka|blazer/i.test(words(outer)) ? 'coat' : 'other' : null
  const value = (s: Shot) => (top ? distance(top.color, s.top) : 0) + (full ? distance(top!.color, s.bottom) : bottom ? distance(bottom.color, s.bottom) : 0) * .7
    + (skirt === !!s.skirt ? 0 : 1000) + (layer === s.layer ? 0 : layer && s.layer ? 60 : 120)
  return [...SHOTS[model]].sort((a, b) => value(a) - value(b))[0].shot
}
const position = (i: number, count: number, scale: number) => 100 * ((i + .5) * scale / count - .5) / (scale - 1) + '%'
/** Style values that show one photo of the 4 by 3 sheet. */
export const shotStyle = (shot: number) => ({ '--fx': position(shot % 4, 4, 4.064), '--fy': position(Math.floor(shot / 4), 3, 3.048), '--cx': position(shot % 4, 4, 4.926) })
