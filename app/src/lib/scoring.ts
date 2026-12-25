/** The outfit compatibility score. Everything here is deterministic and runs without Gemini. */
import { colorScheme, distance, isNeutral, type Scheme } from './color'
import { SCORE_WEIGHTS, type ScorePart, type Weights } from './data/weights'
import { T, list } from './i18n'
import { DIRECTION_AESTHETICS, isEssential, isFull, traits, type Fit, type Labels } from './labels'
import { lookKey, tasteScore, wornRecently, type Profile } from './profile'
import type { Fashion, Garment, Text } from './types'

export interface ScoreContext {
  occasion?: number
  direction?: number
  weather?: number
  fashion?: Fashion
  /** Target colors for top, bottom, shoes and accent. */
  palette?: string[]
  profile?: Profile
  weights?: Weights
}
export interface Score { total: number; parts: Record<ScorePart, number>; scheme: Scheme; warnings: Text[] }
export const PART_NAMES: Record<ScorePart, Text> = {
  color: T('Color', 'Warna'), aesthetic: T('Style', 'Gaya'), occasion: T('Occasion', 'Acara'), fit: T('Fit & shape', 'Potongan & bentuk'),
  preference: T('Your preference', 'Pilihan anda'), weather: T('Weather', 'Cuaca'), accessory: T('Accessories', 'Aksesori'),
}
export const PARTS = Object.keys(SCORE_WEIGHTS) as ScorePart[]

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0)
/** One unsuitable piece spoils an outfit, so the weakest counts as much as the average. */
const strict = (v: number[]) => (v.length ? mean(v) * .5 + Math.min(...v) * .5 : 0)
const clamp = (v: number) => Math.max(0, Math.min(100, v))
/** Expected formality for each occasion, from 1 to 10. */
const DRESS_CODE = [6.5, 3.5, 7, 3, 6.5, 7, 2]
const SPORTY = /sneaker|trainer|running|sport|kasut sukan/i
const DRESSY = /loafer|boot|flat|heel|pump|dress shoe|oxford|derby|brogue|\bbut\b|tumit/i
const OPEN = /sandal|slipper|slide|flip|selipar/i
const words = (g: Garment) => `${g.name.en} ${g.name.ms} ${g.labels?.subtype?.en ?? ''}`
export function shoeKind(g: Garment): 'sneakers' | 'dressy' | 'open' | null {
  const text = words(g)
  return SPORTY.test(text) ? 'sneakers' : DRESSY.test(text) ? 'dressy' : OPEN.test(text) ? 'open' : null
}

/** Only used to order pieces that already passed the collection rule in eligible.ts. How well one fashion category fits a preference. Nothing scores zero, so nothing is ever hidden. */
export function audienceScore(audience: Labels['audience'], fashion?: Fashion) {
  if (!fashion) return 100
  if (audience === null) return 70
  return audience === 0 ? 92 : audience === (fashion === 'male' ? 1 : 2) ? 100 : 15
}
function occasionScore(g: Garment, occasion: number) {
  const l = traits(g), listed = l.occasions.length ? (l.occasions.includes(occasion) ? 100 : 48) : 62
  const dress = l.formality === null ? 65 : clamp(104 - Math.max(0, Math.abs(l.formality - DRESS_CODE[occasion]) - 1) * 17)
  return listed * .65 + dress * .35
}
function directionScore(l: Labels, direction: number) {
  if (!l.aesthetics.length) return 60
  const set = DIRECTION_AESTHETICS[direction], best = Math.min(...l.aesthetics.map(a => set.indexOf(a)).map(i => (i < 0 ? 9 : i)))
  return best === 9 ? 42 : 100 - best * 6
}
/** Two pieces that share an aesthetic, or come from related ones, belong together. */
function related(a: Labels, b: Labels) {
  if (!a.aesthetics.length || !b.aesthetics.length) return 65
  if (a.aesthetics.some(x => b.aesthetics.includes(x))) return 100
  return DIRECTION_AESTHETICS.some(set => a.aesthetics.some(x => set.includes(x)) && b.aesthetics.some(x => set.includes(x))) ? 80 : 40
}
const HEAVY = /knit|wool|sweater|hoodie|coat|fleece|puffer|down jacket|rajut|bulu/i
export function weatherScore(g: Garment, weather: number) {
  const l = traits(g), heavy = HEAVY.test(words(g)) || l.material === 'Knit' || l.material === 'Wool' || l.material === 'Velvet'
  let score = l.weather.length ? (l.weather.includes(weather) ? 100 : weather === 0 ? 72 : 50) : 68
  if (weather === 1 && heavy) score = Math.min(score, g.type === 1 ? 45 : 15)
  if (weather === 1 && g.type === 3) score = Math.min(score, 25)
  if (weather === 2 && heavy) score = Math.max(score, 90)
  if (weather === 3 && g.type === 2 && (l.material === 'Suede' || shoeKind(g) === 'open')) score = Math.min(score, 20)
  return score
}
const LOOSE: Fit[] = ['Oversized', 'Wide or flared', 'Relaxed'], LOUD = ['Striped', 'Checked', 'Floral', 'Graphic', 'Batik', 'Camouflage', 'Other print']
/** Balance between top and bottom. Volume on both halves works mainly for relaxed directions. */
function silhouette(top: Fit | null, bottom: Fit | null, direction?: number) {
  if (!top || !bottom) return 74
  const big = (f: Fit) => f === 'Oversized' || f === 'Wide or flared'
  if (big(top) && big(bottom)) return direction === 2 || direction === 4 || direction === 5 ? 84 : 64
  if (big(top) !== big(bottom)) return LOOSE.includes(top) && LOOSE.includes(bottom) ? 88 : 95
  if (top === 'Slim' && bottom === 'Slim') return 80
  return top === 'Relaxed' && bottom === 'Relaxed' ? (direction === 2 || direction === 5 ? 92 : 82) : 93
}
const isLeather = (l: Labels) => l.material === 'Leather' || l.material === 'Suede'

/** How well one accessory suits a set of clothes, 0 to 100. */
export function accessoryScore(item: Garment, clothes: Garment[], c: ScoreContext) {
  const l = traits(item), shoes = clothes.find(g => g.type === 2), formal = mean(clothes.map(g => traits(g).formality ?? 5))
  const near = Math.min(...clothes.map(g => distance(g.color, item.color))), color = isNeutral(item.color) ? 90 : near < 70 ? 94 : colorScheme([...clothes.map(g => g.color), item.color]).score
  const material = isLeather(l) && shoes && isLeather(traits(shoes)) ? (distance(shoes.color, item.color) < 95 ? 100 : 72) : 80
  const style = mean(clothes.map(g => related(l, traits(g)))), direction = c.direction === undefined ? style : directionScore(l, c.direction)
  const formality = l.formality === null ? 70 : clamp(100 - Math.max(0, Math.abs(l.formality - formal) - 1.5) * 18)
  const occasion = c.occasion === undefined ? 80 : occasionScore(item, c.occasion), weather = c.weather === undefined ? 80 : weatherScore(item, c.weather)
  const wanted = audienceScore(l.audience, c.fashion) * .6 + tasteScore(c.profile, [item]) * .4
  return color * .24 + material * .1 + (style * .5 + direction * .5) * .2 + formality * .12 + occasion * .16 + weather * .08 + wanted * .1
}

/** Scores a complete outfit from 0 to 100, with one value per part. */
export function scoreOutfit(pieces: Garment[], c: ScoreContext = {}): Score {
  const weights = c.weights ?? SCORE_WEIGHTS, clothes = pieces.filter(g => g.type !== 4), extras = pieces.filter(g => g.type === 4), labels = clothes.map(traits), warnings: Text[] = []
  const top = clothes.find(g => g.type === 0), bottom = clothes.find(g => g.type === 1), shoes = clothes.find(g => g.type === 2)
  if (!clothes.length) return { total: 0, parts: Object.fromEntries(PARTS.map(p => [p, 0])) as Record<ScorePart, number>, scheme: 'neutral', warnings }

  const { scheme, score: harmony } = colorScheme(clothes.map(g => g.color))
  let color = harmony
  if (c.palette) {
    const goal = (g: Garment) => c.palette![g.type === 3 ? 1 : Math.min(g.type, 3)]
    color = harmony * .6 + mean(clothes.map(g => clamp(100 - Math.max(0, distance(g.color, goal(g)) - 25) * .42))) * .4
  }
  if (scheme === 'mixed' && harmony < 50) warnings.push(T('These colors compete with each other.', 'Warna-warna ini bersaing antara satu sama lain.'))

  const pairs = labels.flatMap((a, i) => labels.slice(i + 1).map(b => related(a, b)))
  const aesthetic = c.direction === undefined ? mean(pairs.length ? pairs : [75]) : strict(labels.map(l => directionScore(l, c.direction!))) * .7 + mean(pairs.length ? pairs : [75]) * .3
  let occasion = c.occasion === undefined ? 80 : strict(clothes.map(g => occasionScore(g, c.occasion!)))
  if (shoes && c.occasion !== undefined) {
    const kind = shoeKind(shoes), wrong = (c.occasion === 6 && kind === 'dressy') || ([0, 2, 5].includes(c.occasion) && kind === 'open' && (traits(shoes).formality ?? 3) < 5)
    // Sneakers can work at dressier events for relaxed directions, but never as the best choice.
    if (kind === 'sneakers' && [0, 2, 5].includes(c.occasion)) occasion -= [0, 2, 5].includes(c.direction ?? 0) ? 6 : 18
    if (wrong) { occasion -= 35; warnings.push(T('The shoes do not suit this occasion.', 'Kasut ini kurang sesuai untuk acara ini.')) }
  }
  const levels = labels.flatMap(l => (l.formality === null ? [] : [l.formality])), spread = levels.length ? Math.max(...levels) - Math.min(...levels) : 0
  if (spread > 3) occasion -= (spread - 3) * 8

  let fit = top && isFull(top) ? 88 : silhouette(top ? traits(top).fit : null, bottom ? traits(bottom).fit : null, c.direction)
  const loud = labels.filter(l => l.pattern && LOUD.includes(l.pattern))
  if (loud.length > 1) {
    fit -= 26 * (loud.length - 1)
    warnings.push(T('More than one bold pattern.', 'Lebih daripada satu corak yang menonjol.'))
  }
  const taste = tasteScore(c.profile, pieces), wanted = strict(clothes.map(g => audienceScore(traits(g).audience, c.fashion)))
  const clash = clothes.filter(g => audienceScore(traits(g).audience, c.fashion) < 40).length
  // With nothing learned yet, taste neither helps nor hurts much.
  let preference = c.profile ? wanted * .6 + (taste >= 50 ? 75 + (taste - 50) / 2 : taste * 1.5) * .4 : wanted
  const weather = c.weather === undefined ? 80 : strict(clothes.map(g => weatherScore(g, c.weather!)))
  if (c.weather !== undefined && clothes.some(g => weatherScore(g, c.weather!) < 30)) warnings.push(T('One piece does not suit the weather.', 'Satu item kurang sesuai dengan cuaca.'))
  let accessory = extras.length ? mean(extras.map(g => accessoryScore(g, clothes, c))) : 88
  const added = extras.filter(g => !isEssential(g)).length
  if (added > 2) { accessory -= 30 * (added - 2); warnings.push(T('Too many accessories.', 'Terlalu banyak aksesori.')) }

  if (c.profile?.disliked.includes(lookKey(pieces.map(g => g.id)))) preference = 0
  const parts = Object.fromEntries(Object.entries({ color, aesthetic, occasion, fit, preference, weather, accessory }).map(([k, v]) => [k, Math.round(clamp(v))])) as Record<ScorePart, number>
  const share = PARTS.reduce((n, p) => n + weights[p], 0) || 1
  let total = PARTS.reduce((n, p) => n + parts[p] * weights[p], 0) / share
  if (c.profile?.disliked.includes(lookKey(pieces.map(g => g.id)))) total -= 25
  // A clear mismatch with the occasion or the weather cannot hide behind good colors.
  for (const part of [parts.occasion, parts.weather]) total -= Math.max(0, 55 - part) * .4
  // An explicit preference outweighs a small gain elsewhere. The piece still appears when nothing else fits.
  total -= Math.min(10, clash * 8)
  if (wornRecently(c.profile, pieces.map(g => g.id))) total -= 8
  return { total: Math.round(clamp(total)), parts, scheme, warnings }
}
const VERDICTS = list(['Excellent match', 'Good match', 'Workable', 'Weak match'], ['Sangat serasi', 'Serasi', 'Boleh dipakai', 'Kurang serasi'])
export const verdict = (total: number) => VERDICTS[total >= 88 ? 0 : total >= 78 ? 1 : total >= 62 ? 2 : 3]
/** Every outfit is either Male or Female. Pieces that suit both, or an even mix, follow the user's choice. */
export function outfitAudience(pieces: Garment[], chosen: Fashion): 1 | 2 {
  const count = (tag: 1 | 2) => pieces.filter(g => g.type !== 4 && traits(g).audience === tag).length, male = count(1), female = count(2)
  return male === female ? (chosen === 'male' ? 1 : 2) : male > female ? 1 : 2
}
