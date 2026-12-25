/** The shared clothing vocabulary: what Gemini returns, what is stored and what the matching rules read. */
import { CATEGORIES, T, list } from './i18n'
import type { Category, Garment, Tag, Text } from './types'

/** 0 to 4 match the outfit slots. 5 dresses and 6 traditional wear are worn in one of those slots. */
export type Group = 0 | 1 | 2 | 3 | 4 | 5 | 6
export const GROUPS: Text[] = [...CATEGORIES, T('Dresses', 'Gaun'), T('Traditional wear', 'Pakaian tradisional')]
/** Names used in Gemini's structured reply, in Group order. */
export const GROUP_KEYS = ['Tops', 'Bottoms', 'Footwear', 'Outerwear', 'Accessories', 'Dresses', 'Traditional wear'] as const
export const WORN_AS = ['top', 'bottom', 'footwear', 'outerwear', 'accessory', 'full_body'] as const
/** Gemini may answer Unisex for a basic. The app shows such a piece as Male & Female. */
export const AUDIENCE_KEYS = ['Unisex', 'Male', 'Female', 'Uncertain'] as const

export const AESTHETIC_KEYS = ['Casual', 'Smart Casual', 'Streetwear', 'Minimalist', 'Old Money', 'Classic Tailored', 'Korean Style', 'Vintage', 'Y2K', 'Sporty', 'Modest Fashion', 'Formal', 'Relaxed Comfort', 'Luxury', 'Traditional Malaysian Fashion'] as const
export const AESTHETICS = list([...AESTHETIC_KEYS], ['Santai', 'Santai kemas', 'Gaya jalanan', 'Minimalis', 'Old Money', 'Klasik formal', 'Gaya Korea', 'Vintaj', 'Y2K', 'Sporty', 'Fesyen sopan', 'Formal', 'Santai selesa', 'Mewah', 'Tradisional Malaysia'])
export const OCCASION_KEYS = ['Dinner', 'Campus', 'Office', 'Casual Day', 'Date Night', 'Festive', 'Active'] as const
export const WEATHER_KEYS = ['Mild', 'Hot', 'Cool', 'Rain'] as const

export const MATERIAL_KEYS = ['Cotton', 'Linen', 'Denim', 'Wool', 'Knit', 'Leather', 'Suede', 'Silk', 'Satin', 'Chiffon', 'Lace', 'Velvet', 'Synthetic', 'Canvas', 'Metal', 'Straw', 'Songket', 'Unknown'] as const
export type Material = Exclude<(typeof MATERIAL_KEYS)[number], 'Unknown'>
export const MATERIALS = list(MATERIAL_KEYS.slice(0, -1) as string[], ['Kapas', 'Linen', 'Denim', 'Bulu', 'Rajut', 'Kulit', 'Suede', 'Sutera', 'Satin', 'Sifon', 'Renda', 'Baldu', 'Sintetik', 'Kanvas', 'Logam', 'Anyaman', 'Songket'])
export const PATTERN_KEYS = ['Plain', 'Striped', 'Checked', 'Floral', 'Graphic', 'Batik', 'Embroidered', 'Textured', 'Camouflage', 'Color block', 'Other print', 'Unknown'] as const
export type Pattern = Exclude<(typeof PATTERN_KEYS)[number], 'Unknown'>
export const PATTERNS = list(PATTERN_KEYS.slice(0, -1) as string[], ['Kosong', 'Berjalur', 'Berpetak', 'Bunga', 'Grafik', 'Batik', 'Sulaman', 'Bertekstur', 'Celoreng', 'Blok warna', 'Corak lain'])
export const FIT_KEYS = ['Slim', 'Regular', 'Tailored', 'Relaxed', 'Oversized', 'Wide or flared', 'Unknown'] as const
export type Fit = Exclude<(typeof FIT_KEYS)[number], 'Unknown'>
export const FITS = list(FIT_KEYS.slice(0, -1) as string[], ['Ketat', 'Biasa', 'Berpotongan kemas', 'Longgar', 'Besar', 'Lebar atau kembang'])

export const FIELDS = ['audience', 'group', 'color', 'material', 'pattern', 'fit', 'aesthetics', 'occasions', 'weather', 'formality', 'modest'] as const
export type Field = (typeof FIELDS)[number]

export interface NamedColor { hex: string; name: Text }
export interface Labels {
  group: Group
  /** A dress, jumpsuit or matching set that covers both the top and the bottom slot. */
  full: boolean
  /** The fashion category the piece is made for. Null means nobody is sure yet. */
  audience: Tag | null
  subtype: Text | null
  colorName: Text | null
  secondary: NamedColor[]
  material: Material | null
  pattern: Pattern | null
  fit: Fit | null
  aesthetics: number[]
  occasions: number[]
  weather: number[]
  /** Coverage. Null or missing means nobody has said yet. */
  sleeve?: 'long' | 'short' | 'none' | null
  length?: 'full' | 'midi' | 'short' | null
  modest?: boolean | null
  /** 1 very casual to 10 black tie. */
  formality: number | null
  goodColors: string[]
  pairs: Group[]
  /** 0 to 1 for each field, as reported by the source. */
  confidence: Partial<Record<Field, number>>
  reason: Text | null
  by: 'gemini' | 'manual' | 'rules' | 'catalog'
  /** Fields the user corrected. They are never overwritten or flagged. */
  edited: Field[]
}

export const slotOf = (group: Group, worn?: Category): Category => (group < 5 ? (group as Category) : group === 5 ? 0 : worn ?? 0)
export const EMPTY_LABELS: Labels = {
  group: 0, full: false, audience: null, subtype: null, colorName: null, secondary: [], material: null, pattern: null, fit: null, aesthetics: [], occasions: [], weather: [],
  formality: null, goodColors: [], pairs: [], confidence: {}, reason: null, by: 'manual', edited: [],
}

/** Below UNKNOWN a value is dropped. Between UNKNOWN and SURE it is kept and flagged for a check. */
export const UNKNOWN = .5
export const SURE = .75
const empty = (l: Labels, f: Field) => (f === 'color' || f === 'group' || f === 'modest' ? false : Array.isArray(l[f]) ? !(l[f] as number[]).length : l[f] === null)
/** Fields the user should look at before saving. */
export function toCheck(l: Labels): Field[] {
  if (l.by !== 'gemini' && l.by !== 'catalog') return l.audience === null ? ['audience'] : []
  // Fit describes clothing only.
  return FIELDS.filter(f => !(f === 'fit' && (l.group === 2 || l.group === 4)) && !l.edited.includes(f) && (empty(l, f) || (l.confidence[f] ?? 1) < SURE))
}
export function overall(l: Labels): number | null {
  const values = Object.values(l.confidence)
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
}
/** Records a correction. The field then counts as certain. */
export function edit<K extends Field>(l: Labels, field: K, change: Partial<Labels>): Labels {
  return { ...l, ...change, edited: l.edited.includes(field) ? l.edited : [...l.edited, field], confidence: { ...l.confidence, [field]: 1 } }
}

/** Aesthetics that satisfy each of the six style directions. */
export const DIRECTION_AESTHETICS = [[1, 4, 6, 0], [3, 6, 4], [2, 8, 9, 7], [5, 11, 4, 13], [10, 14, 3], [12, 0, 9]]
/** The aesthetic each direction names. */
export const DIRECTION_MAIN = [1, 3, 2, 5, 10, 12]
export const directionsFor = (l: Labels) => DIRECTION_AESTHETICS.flatMap((set, d) => (l.aesthetics.some(a => set.includes(a)) ? [d] : []))

const WORDS: [RegExp, Partial<Labels>][] = [
  [/hoodie|sweatshirt/i, { fit: 'Relaxed', material: 'Cotton', formality: 2, aesthetics: [2, 0, 12], occasions: [1, 3, 6], weather: [0, 2] }],
  [/t-?shirt|\btee\b|\bT merah|singlet|tank/i, { fit: 'Regular', material: 'Cotton', formality: 2, aesthetics: [0, 12, 2], occasions: [1, 3, 6], weather: [0, 1] }],
  [/baju kurung|kebaya|baju melayu|songket|sampin|jubah|abaya/i, { group: 6, formality: 7, aesthetics: [14, 10], occasions: [5, 0], weather: [0, 1] }],
  [/hijab|tudung|shawl|selendang/i, { formality: 5, aesthetics: [10], occasions: [0, 1, 2, 3, 4, 5], weather: [0, 1, 2], audience: 2 }],
  [/batik/i, { pattern: 'Batik', formality: 6, aesthetics: [14, 1], occasions: [5, 0, 2], weather: [0, 1] }],
  [/blazer|suit\b/i, { fit: 'Tailored', formality: 8, aesthetics: [5, 11, 4], occasions: [2, 0, 5], weather: [0, 2] }],
  [/tailor|trouser|slack|formal|chino/i, { fit: 'Tailored', formality: 7, aesthetics: [5, 1, 3], occasions: [2, 0, 4], weather: [0, 2, 1] }],
  [/blouse|blaus/i, { fit: 'Regular', formality: 6, aesthetics: [1, 5], occasions: [2, 0, 4, 5], weather: [0, 1] }],
  [/shirt|kemeja|oxford|polo/i, { fit: 'Regular', material: 'Cotton', formality: 5, aesthetics: [1, 3], occasions: [1, 2, 3], weather: [0, 1] }],
  [/knit|sweater|cardigan|rajut|kardigan|wool|fleece/i, { fit: 'Relaxed', material: 'Knit', formality: 4, aesthetics: [12, 3, 6], occasions: [1, 3, 4], weather: [2, 0] }],
  [/jean|denim/i, { material: 'Denim', formality: 3, aesthetics: [0, 2, 1], occasions: [1, 3], weather: [0, 2] }],
  [/cargo|jogger|track|legging|sport|running|gym/i, { fit: 'Relaxed', formality: 2, aesthetics: [9, 2, 12], occasions: [6, 3, 1], weather: [0, 1] }],
  [/shorts|seluar pendek/i, { formality: 2, aesthetics: [0, 9], occasions: [3, 6], weather: [1] }],
  [/skirt|dress|gown|gaun/i, { fit: 'Wide or flared', formality: 6, aesthetics: [1, 10], occasions: [0, 4, 5, 3], weather: [0, 1] }],
  [/sneaker|trainer|canvas shoe/i, { formality: 3, aesthetics: [0, 2, 9, 3], occasions: [1, 3, 6], weather: [0, 1, 2] }],
  [/heel|pump|stiletto|tumit/i, { formality: 8, aesthetics: [5, 11, 13], occasions: [0, 2, 4, 5], weather: [0, 1] }],
  [/loafer|brogue|derby|dress shoe/i, { material: 'Leather', formality: 7, aesthetics: [5, 4, 1], occasions: [2, 0, 4, 5], weather: [0, 2] }],
  [/\bflats?\b|ballet/i, { formality: 5, aesthetics: [1, 3, 10], occasions: [2, 0, 4, 3, 5], weather: [0, 1] }],
  [/boot|\bbut\b/i, { material: 'Leather', formality: 5, aesthetics: [7, 5, 2], occasions: [0, 4, 3], weather: [2, 3, 0] }],
  [/sandal|slipper|selipar/i, { formality: 2, aesthetics: [0, 12], occasions: [3, 5], weather: [1, 0] }],
  [/trench|raincoat|waterproof|hujan/i, { formality: 6, aesthetics: [5, 4], occasions: [2, 0, 1, 4], weather: [3, 2] }],
  [/coat|kot\b/i, { material: 'Wool', formality: 6, aesthetics: [5, 4, 3], occasions: [2, 0, 4], weather: [2] }],
  [/jacket|jaket/i, { formality: 3, aesthetics: [2, 0, 7], occasions: [1, 3, 4], weather: [2, 0] }],
  [/watch|jam tangan/i, { material: 'Metal', formality: 6, aesthetics: [5, 3, 4, 1], occasions: [0, 1, 2, 3, 4, 5], weather: [0, 1, 2, 3] }],
  [/belt|tali pinggang/i, { material: 'Leather', formality: 6, aesthetics: [5, 1], occasions: [2, 0, 3, 4], weather: [0, 1, 2, 3] }],
  [/\bcap\b|topi|beanie|bucket hat/i, { formality: 2, aesthetics: [2, 9, 0], occasions: [6, 3, 1], weather: [0, 1] }],
  [/sunglass|cermin mata/i, { formality: 4, aesthetics: [0, 3, 1], occasions: [3, 1, 6], weather: [1, 0] }],
  [/\btie\b|tali leher/i, { formality: 9, aesthetics: [11, 5], occasions: [2, 0, 5], weather: [0, 1, 2, 3], audience: 1 }],
  [/earring|necklace|bracelet|ring\b|anting|rantai|gelang|cincin|brooch|kerongsang/i, { material: 'Metal', formality: 6, aesthetics: [3, 13, 1], occasions: [0, 2, 4, 5], weather: [0, 1, 2, 3] }],
  [/backpack|beg galas/i, { formality: 2, aesthetics: [0, 9, 2], occasions: [1, 6, 3], weather: [0, 1, 2] }],
  [/bag|tote|beg|clutch/i, { formality: 5, aesthetics: [1, 3], occasions: [0, 1, 2, 3, 4], weather: [0, 1, 2] }],
]
const MODIFIERS: [RegExp, Partial<Labels>][] = [
  [/strip|jalur/i, { pattern: 'Striped' }], [/check|plaid|petak|tartan/i, { pattern: 'Checked' }], [/floral|bunga/i, { pattern: 'Floral' }], [/graphic|print|grafik/i, { pattern: 'Graphic' }],
  [/camo|celoreng/i, { pattern: 'Camouflage' }], [/embroider|sulam/i, { pattern: 'Embroidered' }], [/linen/i, { material: 'Linen' }], [/leather|kulit/i, { material: 'Leather' }],
  [/silk|sutera/i, { material: 'Silk' }], [/satin/i, { material: 'Satin' }], [/oversize|besar/i, { fit: 'Oversized' }], [/wide|flare|lebar|kembang/i, { fit: 'Wide or flared' }], [/slim|skinny|ketat/i, { fit: 'Slim' }],
]
/** A weak guess from the item name, for pieces saved before labels existed or typed in by hand. */
export function inferLabels(g: Pick<Garment, 'name' | 'type' | 'tag'>): Labels {
  const text = `${g.name.en} ${g.name.ms}`, found = WORDS.find(([words]) => words.test(text))?.[1] ?? {}
  const extra = Object.assign({}, ...MODIFIERS.filter(([words]) => words.test(text)).map(([, value]) => value)) as Partial<Labels>
  return { ...EMPTY_LABELS, group: g.type, ...found, ...extra, audience: g.tag || (found.audience ?? null), full: false, by: 'rules' }
}
const known = new WeakMap<object, Labels>()
/** Labels used for matching. Stored labels win, and name guesses only fill what is still unknown. */
export function traits(g: Garment): Labels {
  const old = known.get(g)
  if (old) return old
  const guess = inferLabels(g), own = g.labels
  const value: Labels = !own ? guess : {
    ...own, material: own.material ?? guess.material, pattern: own.pattern ?? guess.pattern, fit: own.fit ?? guess.fit, formality: own.formality ?? guess.formality,
    aesthetics: own.aesthetics.length ? own.aesthetics : guess.aesthetics, occasions: own.occasions.length ? own.occasions : guess.occasions, weather: own.weather.length ? own.weather : guess.weather,
  }
  known.set(g, value)
  return value
}
/** Hijabs and socks are part of getting dressed, so they are not counted as extra accessories. */
export const isEssential = (g: Garment) => g.type === 4 && /hijab|tudung|\bsocks?\b|stokin|sarung kaki/i.test(`${g.name.en} ${g.name.ms} ${g.labels?.subtype?.en ?? ''}`)
export const isFull = (g: Garment) => !!g.labels?.full

/** Labels for a published catalogue record, which uses the six direction codes and free text. */
export function catalogLabels(g: { type: number; tag: number; subtype?: string | null; colorName?: string | null; directions: number[]; occasions: number[]; weather: number[]; material?: string | null; fit?: string | null; full?: boolean; labels?: Labels | null }): Labels {
  if (g.labels) return g.labels
  const find = <K extends string>(keys: readonly K[], text?: string | null) => (text ? keys.find(k => k !== 'Unknown' && text.toLowerCase().includes(k.toLowerCase().split(' ')[0])) ?? null : null)
  return {
    ...EMPTY_LABELS, group: g.type as Group, full: !!g.full, audience: g.tag as Tag, subtype: g.subtype ? { en: g.subtype, ms: g.subtype } : null, colorName: g.colorName ? { en: g.colorName, ms: g.colorName } : null,
    aesthetics: g.directions.map(d => DIRECTION_MAIN[d]), occasions: g.occasions, weather: g.weather, material: find(MATERIAL_KEYS, g.material) as Material | null, fit: find(FIT_KEYS, g.fit) as Fit | null, by: 'catalog',
  }
}
