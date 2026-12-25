/**
 * The one place that decides which clothes may be recommended.
 * Every suggestion, search, palette, swap and shopping idea goes through here before any color, style or weather score.
 */
import { distance } from './color'
import { T } from './i18n'
import { isEssential, isFull, traits, type Labels } from './labels'
import type { Fashion, Garment, Text } from './types'

export type Gender = 'male' | 'female' | 'unisex' | 'unknown'
const NAMES = ['unisex', 'male', 'female'] as const
/** The collection a garment was designed for. It says nothing about the person who wears it. */
export function genderOf(g: Garment): Gender {
  const audience = g.labels ? g.labels.audience : traits(g).audience
  return audience === null ? 'unknown' : NAMES[audience]
}
export const isGenderCompatible = (item: { gender: Gender }, selected: Fashion) => item.gender === selected || item.gender === 'unisex'

const BARE = /\btank\b|singlet|sleeveless|strapless|camisole|cropped top|crop top|\bmini\b|\bshorts\b|seluar pendek|tanpa lengan/i, SHORT = /short.?sleeve|lengan pendek|t-?shirt|\btee\b|\bpolo\b/i, LONG = /long.?sleeve|lengan panjang/i
/** Whether a piece suits modest (tutup aurat) outfits. Labels decide first, then plain words in the name. */
export function isModest(g: Garment): boolean {
  if (typeof g.labels?.modest === 'boolean') return g.labels.modest
  const text = `${g.name.en} ${g.name.ms} ${g.labels?.subtype?.en ?? ''}`, l = traits(g)
  if (BARE.test(text) || l.sleeve === 'none' || l.sleeve === 'short' || ((g.type === 1 || l.full) && l.length === 'short')) return false
  if (g.type === 0 && SHORT.test(text) && !LONG.test(text) && l.sleeve !== 'long') return false
  return !(g.type === 1 && l.fit === 'Slim') && !(g.type === 0 && l.fit === 'Slim')
}

export interface Selection { gender: Fashion; /** Applies to women's outfits only. */ modest: boolean }
/** Outer layers and accessories cannot break coverage, so the modest rule covers tops, bottoms and full sets. */
export const isEligible = (g: Garment, s: Selection) => !g.deleted && isGenderCompatible({ gender: genderOf(g) }, s.gender) && !(s.modest && s.gender === 'female' && g.type < 2 && !isModest(g))

export type Problem = 'unknown_piece' | 'repeated_piece' | 'gender' | 'unreviewed' | 'category' | 'modest'
export const PROBLEMS: Record<Problem, Text> = {
  unknown_piece: T('A piece of this outfit is no longer available.', 'Satu item dalam gaya ini tidak lagi tersedia.'), repeated_piece: T('The same piece appears twice.', 'Item yang sama muncul dua kali.'),
  gender: T('One piece belongs to the other collection.', 'Satu item daripada koleksi yang lain.'), unreviewed: T('One piece needs its collection checked first.', 'Satu item perlu disemak koleksinya dahulu.'),
  category: T('The outfit is not complete.', 'Gaya ini tidak lengkap.'), modest: T('One piece does not give full coverage.', 'Satu item tidak cukup menutup aurat.'),
}
/** Final check before an outfit is shown. An empty list means it may be recommended. */
export function validateOutfit(ids: string[], pieces: Garment[], s: Selection): Problem[] {
  const found = new Set<Problem>(), count = (k: number) => pieces.filter(p => p.type === k).length, full = pieces.some(isFull)
  if (pieces.length !== ids.length || pieces.some(p => p.deleted)) found.add('unknown_piece')
  if (new Set(ids).size !== ids.length) found.add('repeated_piece')
  for (const p of pieces) {
    if (genderOf(p) === 'unknown') found.add('unreviewed')
    else if (!isGenderCompatible({ gender: genderOf(p) }, s.gender)) found.add('gender')
    else if (!isEligible(p, s) && !p.deleted) found.add('modest')
  }
  // Hijabs and socks belong to getting dressed. At most two other accessories keep an outfit wearable.
  if (count(0) !== 1 || count(1) !== (full ? 0 : 1) || count(2) !== 1 || count(3) > 1 || pieces.filter(p => p.type === 4 && !isEssential(p)).length > 2) found.add('category')
  return [...found]
}

const kind = (g: Garment) => (g.labels?.subtype ?? traits(g).subtype)?.en.trim().toLowerCase() ?? null
/**
 * Whether an owned piece can really stand in for one an outfit needs. Color or category alone is never enough:
 * it must be the same collection, slot, kind of garment, cut and pattern, in nearly the same color.
 */
export function canReplace(owned: Garment, needed: Garment): boolean {
  if (owned.id === needed.id) return true
  const a = traits(owned), b = traits(needed), one = genderOf(owned), other = genderOf(needed)
  return !owned.deleted && !needed.deleted && one !== 'unknown' && one === other && owned.type === needed.type && isFull(owned) === isFull(needed) && kind(owned) !== null && kind(owned) === kind(needed) && a.fit === b.fit && a.pattern === b.pattern && distance(owned.color, needed.color) < 32
}
/** IDs an outfit still needs. Each owned piece can fill one place only. */
export function missingPieces(needed: Garment[], owned: Garment[]): string[] {
  const free = new Map(owned.map(g => [g.id, g])), open: Garment[] = []
  for (const n of needed) if (!n.deleted && free.has(n.id)) free.delete(n.id); else open.push(n)
  return open.filter(n => { const match = [...free.values()].find(g => canReplace(g, n)); if (match) free.delete(match.id); return !match }).map(n => n.id)
}

/** Clear words for one collection. Color is never used. Anything else stays unknown until the user decides. */
const FEMALE = /\b(women|women's|woman|ladies|skirt|blouse|gown|kebaya|kurung|hijab|tudung|shawl(?! (?:collar|cardigan|lapel))|selendang|bawal|handbag|purse|clutch|stiletto|pumps?|ballet|mary jane|kitten heel|bra|peplum|wanita|perempuan|blaus|beg tangan|kerongsang|brooch)\b/i, MALE = /\b(men|man|men's|gents|baju melayu|songkok|samping|sampin|necktie|cufflinks?|tuxedo|lelaki|tali leher)\b|\btie\b(?![- ]?(?:dye|neck|waist|front))/i
export function genderFromWords(text: string): Labels['audience'] {
  const female = FEMALE.test(text), male = MALE.test(text)
  return female === male ? null : female ? 2 : 1
}

/** Settles a collection against the words in the name. A clear contradiction becomes unknown, so the user is asked. */
export function checkAudience(audience: Labels['audience'], text: string): Labels['audience'] {
  const words = genderFromWords(text)
  return words === null || words === audience ? audience : audience ? null : words
}
/** For outfits the user saved: hides only those with a piece that clearly belongs to the other collection. */
export const suitsSelection = (pieces: Garment[], fashion: Fashion) => pieces.every(p => p.deleted || genderOf(p) === 'unknown' || isGenderCompatible({ gender: genderOf(p) }, fashion))

/** The structured record used by the dataset, tests and any future export. */
export const toMetadata = (g: Garment, source: 'wardrobe' | 'starter' | 'library' = 'wardrobe') => {
  const l = traits(g)
  return { id: g.id, name: g.name.en, gender: genderOf(g), category: ['tops', 'bottoms', 'footwear', 'outerwear', 'accessories'][g.type], subcategory: l.subtype?.en ?? null, colour: g.color, style: l.aesthetics, modestCompatible: isModest(g), source, classificationConfidence: l.confidence.audience ?? (genderOf(g) === 'unknown' ? 0 : 1) }
}
