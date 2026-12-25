import { SCHEMES, distance, hex, mix, rgb } from './color'
import { CATALOG } from './data/catalog'
import { STORIES } from './data/stories'
import { PALETTES } from './data/palettes'
import { ACCESSORY_MIN } from './data/weights'
import { DIRECTIONS, DIRECTION_TIPS, OCCASIONS, STYLES, T } from './i18n'
import { isEligible, isGenderCompatible, missingPieces, validateOutfit, type Selection } from './eligible'
import { isEssential, isFull, traits } from './labels'
import { lookKey, tasteScore, type Profile } from './profile'
import { accessoryScore, audienceScore, scoreOutfit, shoeKind, weatherScore, type Score, type ScoreContext } from './scoring'
import type { Fashion, Garment, Outfit, OutfitInput, Prefs, SavedLook, Snapshot, Tag, Text } from './types'

export interface Ctx {
  prefs: Prefs
  /** The wardrobe: uploads, library pieces marked "I own this" and the starter clothes. */
  inventory: Garment[]
  pin: string | null
  /** The selected collection. It is a strict rule: other clothes are never recommended. */
  fashion: Fashion
  /** Full coverage for women's outfits. On unless the user turns it off. */
  modest?: boolean
  /** What the app has learned on this device. */
  profile?: Profile
}

export const DEFAULT_PREFS: Prefs = {
  destination: 2, direction: 1, upgrade: 0, palette: 3, custom: false, swatches: PALETTES[3].tones,
  rule: 2, weather: 0, shoe: 0, extras: 1,
}

/** Maps an occasion to one of the four broad styles used for filtering. */
export const broadStyle = (destination: number) => [3, 0, 1, 0, 3, 3, 0][destination]
export const selection = (ctx: Ctx): Selection => ({ gender: ctx.fashion, modest: ctx.modest !== false })
const pools = new WeakMap<Ctx, Garment[]>()
/** The filtered wardrobe. Every recommendation below starts from this list and never from the full inventory. */
export function pool(ctx: Ctx): Garment[] {
  const old = pools.get(ctx)
  if (old) return old
  const rule = selection(ctx), all = ctx.inventory.filter(g => isEligible(g, rule))
  pools.set(ctx, all)
  return all
}
/** Keeps only outfits that pass the final check. Outfits with a removed or unknown piece are left out as well. */
export const validLooks = <L extends { ids: string[] }>(looks: L[], ctx: Ctx, find: (ids: string[]) => Garment[]): L[] => looks.filter(l => !validateOutfit(l.ids, find(l.ids), selection(ctx)).length)
const keyOf = (ids: string[]) => ids.join(',')

export function targets(prefs: Prefs): string[] {
  const c = prefs.swatches[0]
  if (prefs.rule === 1) return [c, mix(c, '#000000', .52), mix(c, '#ffffff', .48), mix(c, '#000000', .32)]
  if (prefs.rule === 2) return [c, '#252939', '#ede5d7', hex(rgb(c).map(v => 255 - v))]
  return prefs.swatches
}
export const paletteName = (prefs: Prefs): Text => (prefs.custom ? T('Custom', 'Pilihan sendiri') : PALETTES[prefs.palette].name)

export function closetPalette(ctx: Ctx): string[] {
  return targets(ctx.prefs).flatMap((goal, k) => {
    const near = pool(ctx).filter(g => g.type === [0, 1, 2, 4][k]).sort((a, b) => distance(a.color, goal) - distance(b.color, goal))
    return near.length ? [near[0].color] : []
  })
}

export const scoreContext = (ctx: Ctx, prefs: Prefs | null = ctx.prefs): ScoreContext => ({
  fashion: ctx.fashion, profile: ctx.profile, ...(prefs ? { occasion: prefs.destination, direction: prefs.direction, weather: prefs.weather, palette: targets(prefs) } : {}),
})
/** The occasion that best represents each of the four broad styles. */
const STYLE_OCCASION = [3, 2, 3, 0], STYLE_DIRECTION = [undefined, undefined, 2, undefined]
/** Scores any outfit card. Planned looks use their own preferences, others use the occasion they were made for. */
export function scoreLook(o: OutfitInput & { pieces: Garment[] }, ctx: Ctx): Score {
  const pieces = o.pieces.filter(g => !g.deleted), prefs = o.plan ? o.prefs ?? ctx.prefs : o.prefs ?? null
  return scoreOutfit(pieces, prefs ? scoreContext(ctx, prefs) : { ...scoreContext(ctx, null), occasion: o.occasionId ?? STYLE_OCCASION[o.style], direction: o.directionId ?? STYLE_DIRECTION[o.style] })
}

export function shoeMatches(g: Garment, shoe: number) {
  return !shoe || shoeKind(g) === (shoe === 1 ? 'sneakers' : 'dressy')
}
export interface Ranked { ids: string[]; score: Score }
/** Garments kept per slot before every combination is scored. The suggestion list uses fewer, since it runs 14 times. */
const POOL = 9, SMALL_POOL = 6
const cache = new WeakMap<Ctx, Map<string, Ranked[]>>()

/** Scores real combinations of owned pieces and returns the best different ones first. */
export function rankLooks(ctx: Ctx, limit = 15, prefs: Prefs = ctx.prefs, usePalette = true): Ranked[] {
  const memo = cache.get(ctx) ?? new Map<string, Ranked[]>(), memoKey = [limit, usePalette, JSON.stringify(prefs)].join('|')
  cache.set(ctx, memo)
  const ready = memo.get(memoKey)
  if (ready) return ready
  const c = { ...scoreContext(ctx, prefs), ...(usePalette ? {} : { palette: undefined }) }, goals = targets(prefs), size = usePalette ? POOL : SMALL_POOL, wardrobe = pool(ctx), pinned = wardrobe.find(g => g.id === ctx.pin)
  const slot = (k: number, filter: (g: Garment) => boolean = () => true) => {
    if (pinned && pinned.type === k) return [pinned]
    let all = wardrobe.filter(g => g.type === k && filter(g))
    // Clothes for other weather stay available when nothing better exists. The collection rule has no such exception.
    const suitable = all.filter(g => weatherScore(g, prefs.weather) >= 30)
    if (suitable.length) all = suitable
    if (all.length <= size) return all
    const alone = (g: Garment) => {
      const s = scoreOutfit([g], { ...c, palette: undefined })
      return s.parts.occasion * .3 + s.parts.aesthetic * .25 + s.parts.weather * .15 + audienceScore(traits(g).audience, c.fashion) * .2 + tasteScore(c.profile, [g]) * .1 - (usePalette ? distance(g.color, goals[k === 3 ? 1 : Math.min(k, 3)]) * .12 : 0)
    }
    return all.map(g => ({ g, s: alone(g) })).sort((a, b) => b.s - a.s).slice(0, size).map(x => x.g)
  }
  const tops = slot(0), bottoms = slot(1), shoes = slot(2, g => shoeMatches(g, prefs.shoe))
  const layered = prefs.weather > 1 || (!prefs.weather && prefs.direction === 2) || pinned?.type === 3, layers = layered ? slot(3) : []
  const extras = pinned?.type === 4 && !isEssential(pinned) ? [pinned] : prefs.extras ? wardrobe.filter(g => g.type === 4 && !isEssential(g)) : []
  // A women's outfit is finished with an owned hijab and long socks when modest styling is on.
  const covers = ctx.fashion === 'female' && ctx.modest !== false ? [/hijab|tudung/i, /sock|stokin/i].map(test => wardrobe.filter(g => isEssential(g) && test.test(`${g.name.en} ${g.name.ms}`))) : []

  // A missing slot is left out, so the page can explain what to add.
  const orNone = (all: Garment[]): (Garment | null)[] => (all.length ? all : [null])
  const cores: { pieces: Garment[]; s: number }[] = []
  for (const top of orNone(tops)) {
    const full = !!top && isFull(top)
    if (full && pinned?.type === 1) continue
    for (const bottom of full ? [null] : orNone(bottoms)) for (const shoe of orNone(shoes)) {
      const pieces = [top, bottom, shoe].filter((g): g is Garment => !!g)
      cores.push({ pieces, s: scoreOutfit(pieces, c).total })
    }
  }
  cores.sort((a, b) => b.s - a.s)
  const finished = cores.slice(0, 60).map(({ pieces }) => {
    let best = pieces
    if (layers.length) best = layers.map(g => [...pieces, g]).map(p => ({ p, s: scoreOutfit(p, c).total })).sort((a, b) => b.s - a.s)[0].p
    const extra = extras.map(g => ({ g, s: accessoryScore(g, best, c) })).sort((a, b) => b.s - a.s)[0]
    if (extra && (extra.g === pinned || extra.s >= ACCESSORY_MIN)) best = [...best, extra.g]
    for (const [i, choices] of covers.entries()) {
      // Boots already cover the ankles.
      if (i === 1 && best.some(g => g.type === 2 && /boots?\b|\bbut\b/i.test(g.name.en))) continue
      const cover = pinned && choices.includes(pinned) ? pinned : [...choices].sort((a, b) => accessoryScore(b, best, c) - accessoryScore(a, best, c))[0]
      if (cover) best = [...best, cover]
    }
    return { ids: best.map(g => g.id), score: scoreOutfit(best, c) }
  })
  // Each next pick loses points for repeating pieces, so alternatives really differ.
  const chosen: Ranked[] = [], left = [...finished], used = new Map<string, number>(), shown = new Set(ctx.profile?.shown)
  while (chosen.length < limit && left.length) {
    const value = (r: Ranked) => r.score.total - r.ids.reduce((n, id) => n + (used.get(id) ?? 0), 0) * 3 - (chosen.length && shown.has(lookKey(r.ids)) ? 3 : 0)
    let at = 0
    for (let i = 1; i < left.length; i++) if (value(left[i]) > value(left[at])) at = i
    const [next] = left.splice(at, 1)
    next.ids.forEach(id => used.set(id, (used.get(id) ?? 0) + 1))
    chosen.push(next)
  }
  memo.set(memoKey, chosen)
  return chosen
}
/** One outfit from the ranked list. Variant 0 is the best match. */
export function buildLook(ctx: Ctx, variant = 0): string[] {
  const all = rankLooks(ctx)
  return all.length ? all[variant % all.length].ids : []
}
/** The best outfit not shown yet in this result. Starts over when every combination was seen. */
export function nextLook(ctx: Ctx, seen: string[][], current: string[]): string[] {
  const all = rankLooks(ctx, 40).filter(r => !missingSlots(r.ids, ctx.inventory).length), old = new Set(seen.map(lookKey))
  return (all.find(r => !old.has(lookKey(r.ids))) ?? all.find(r => lookKey(r.ids) !== lookKey(current)))?.ids ?? current
}
export function missingSlots(ids: string[], inventory: Garment[]) {
  const pieces = inventory.filter(g => ids.includes(g.id))
  return [0, 1, 2].filter(k => !pieces.some(g => g.type === k || (k === 1 && isFull(g))))
}

/** Library pieces offered per slot, so a request to Gemini stays small. */
const BORROWED = 14
/** The pieces that suit the chosen occasion, style and weather best, a few per slot. The fixed piece always stays. */
export function shortlist(ctx: Ctx, perSlot = 24): Garment[] {
  const c = scoreContext(ctx), all = pool(ctx).map(g => ({ g, s: scoreOutfit([g], c).total })).sort((a, b) => b.s - a.s).map(x => x.g)
  return [0, 1, 2, 3, 4].flatMap(k => all.filter(g => g.type === k).filter((g, i) => i < perSlot || g.id === ctx.pin))
}
/**
 * Lets Pakai AI work before the wardrobe is complete. When no full outfit can be made from owned clothes, library pieces join,
 * but only in the slots the wardrobe cannot fill. With a complete wardrobe the same context comes back and nothing is borrowed.
 */
export function withLibrary(ctx: Ctx, library: Garment[]): Ctx {
  const gaps = missingSlots(buildLook(ctx), ctx.inventory)
  if (!gaps.length) return ctx
  const own = pool(ctx), owned = new Set(ctx.inventory.map(g => g.id)), c = scoreContext(ctx), offered = pool({ ...ctx, inventory: library.filter(g => !owned.has(g.id)) })
  const best = (all: Garment[]) => all.map(g => ({ g, s: scoreOutfit([g], c).total })).sort((a, b) => b.s - a.s).slice(0, BORROWED).map(x => x.g)
  const extra = (g: Garment) => g.type === 4 && !isEssential(g), cover = (g: Garment) => g.type === 4 && isEssential(g)
  const borrowed = [
    ...gaps.flatMap(k => best(offered.filter(g => g.type === k && (k !== 2 || shoeMatches(g, ctx.prefs.shoe))))),
    // Layers and accessories are borrowed only for a whole library outfit, so a partly owned one asks for as little as possible.
    ...(gaps.length < 3 ? [] : [(g: Garment) => g.type === 3, extra, cover].flatMap(test => (own.some(test) ? [] : best(offered.filter(test))))),
  ]
  return borrowed.length ? { ...ctx, inventory: [...ctx.inventory, ...borrowed] } : ctx
}

export interface OutfitRules extends Selection { pin: string | null; extras: 0 | 1; shoe: number }
/** Checks a proposed outfit against the wardrobe. Used for every Gemini reply on both server and client. */
export function isValidOutfit(ids: string[], wardrobe: Garment[], rules: OutfitRules) {
  if (new Set(ids).size !== ids.length) return false
  const pieces = ids.flatMap(id => wardrobe.find(g => g.id === id) ?? [])
  if (validateOutfit(ids, pieces, rules).length || pieces.filter(p => p.type === 4 && !isEssential(p)).length > 1) return false
  const pinned = rules.pin && wardrobe.some(g => g.id === rules.pin) ? rules.pin : null
  if (pinned && !ids.includes(pinned)) return false
  return pieces.every(p => {
    if (p.id === pinned) return true
    if (p.type === 4) return isEssential(p) || !!rules.extras
    return p.type !== 2 || shoeMatches(p, rules.shoe)
  })
}
export interface Suggestion { ids: string[]; why?: Text; tip?: Text; name?: Text; by: 'gemini' | 'local' }
/** Combines Gemini's ideas with the local ranking. Every idea gets the same score, and the best comes first. */
export function mergeIdeas(ctx: Ctx, ideas: Omit<Suggestion, 'by'>[]): Suggestion[] {
  const c = scoreContext(ctx), find = (ids: string[]) => ids.flatMap(id => ctx.inventory.find(g => g.id === id) ?? [])
  const scored = ideas.map(idea => ({ ...idea, by: 'gemini' as const, s: scoreOutfit(find(idea.ids), c).total })).sort((a, b) => b.s - a.s)
  const seen = new Set(scored.map(i => lookKey(i.ids))), local = rankLooks(ctx).filter(r => !seen.has(lookKey(r.ids))).slice(0, 3)
  const best = scored[0]?.s ?? 0
  // A local match leads only when it is clearly stronger than Gemini's best idea.
  const lead = local.filter(r => r.score.total > best + 10).slice(0, 1), rest = local.filter(r => !lead.includes(r))
  return [...lead.map(r => ({ ids: r.ids, by: 'local' as const })), ...scored.map(({ s: _, ...idea }) => idea), ...rest.map(r => ({ ids: r.ids, by: 'local' as const }))]
}

export const alreadyOwns = (inventory: Garment[], id: number) => inventory.some(g => CATALOG[id].owned.test(g.name.en) || CATALOG[id].owned.test(g.name.ms))

/** Catalog ideas that the active wardrobe lacks, best first. */
export function shoppingIds(ctx: Ctx): number[] {
  const { weather, extras, destination } = ctx.prefs
  const climate = weather === 1 ? [2, 4] : weather === 2 ? [7] : weather === 3 ? [3] : []
  const personal = ctx.fashion === 'male' ? [1, 8] : [5, 4]
  const order = [...personal, ...climate, ...[[0, 1, 2], [3, 1, 6], [8, 0, 4], [5, 6, 1]][broadStyle(destination)], 0, 1, 2, 3, 4, 5, 6, 7, 8]
  return [...new Set(order)].filter(i => isGenderCompatible(CATALOG[i], ctx.fashion) && !(i === 0 && ctx.fashion === 'female' && ctx.modest !== false) && !alreadyOwns(pool(ctx), i) &&
    (extras || [0, 2, 3, 7].includes(i)) && !(weather === 1 && i === 7) && !(weather === 3 && i === 2))
}
export function upgradePool(ctx: Ctx) {
  const { shoe, destination, weather } = ctx.prefs
  return shoppingIds(ctx).filter(i => !(i === 2 && (shoe || destination === 6)) && !(i === 3 && weather === 1))
}
/** At most one complementary item, or null when nothing useful is missing. */
export function upgradeId(ctx: Ctx): number | null {
  if (!ctx.prefs.upgrade) return null
  const pool = upgradePool(ctx)
  const event = [[6, 3, 5], [8, 0, 1], [3, 1, 6], [0, 4, 2], [5, 6, 3], [6, 5, 4], [8, 0, 4]][ctx.prefs.destination]
  const taste = [[1, 3], [0, 1], [8, 0], [3, 1], [6, 7], [0, 4]][ctx.prefs.direction]
  return [...(ctx.prefs.weather === 2 ? [7] : []), event[0], ...taste, ...event, ...pool].find(i => pool.includes(i)) ?? null
}

/** Which of the four broad filters a garment belongs to: casual, work, streetwear, dinner. */
export function garmentStyles(g: Garment): number[] {
  const { aesthetics: a, occasions: o } = traits(g), has = (...codes: number[]) => a.some(x => codes.includes(x))
  if (!a.length && !o.length) return [0, 1, 2, 3]
  const found = [has(0, 9, 12) || o.includes(3), o.includes(2) || has(5, 11), has(2, 8), o.includes(0) || o.includes(4)].flatMap((yes, i) => (yes ? [i] : []))
  return found.length ? found : [0]
}

/** Occasion and direction pairs behind the suggestion list. */
const PLANS = [[3, 5], [2, 3], [1, 2], [0, 0], [4, 1], [5, 4], [6, 5], [3, 0], [2, 1], [1, 5], [0, 3], [4, 0], [6, 2], [5, 0]]
const suggestions = new WeakMap<Ctx, OutfitInput[]>()
/** Up to 100 complete, scored combinations from the active wardrobe. */
export function ownLooks(ctx: Ctx): OutfitInput[] {
  const old = suggestions.get(ctx)
  if (old) return old
  const lists = PLANS.map(([destination, direction]) =>
    rankLooks(ctx, 10, { ...ctx.prefs, destination, direction }, false).filter(r => !missingSlots(r.ids, ctx.inventory).length).map(r => ({ ...r, destination, direction })))
  const strong = lists.map(l => l.filter(r => r.score.total >= 60)), use = strong.some(l => l.length) ? strong : lists, rows: OutfitInput[] = [], seen = new Set<string>()
  for (let round = 0; round < 10; round++) for (const r of use.flatMap(l => l[round] ?? []).sort((a, b) => b.score.total - a.score.total)) {
    if (seen.has(lookKey(r.ids)) || rows.length >= 100) continue
    seen.add(lookKey(r.ids))
    const number = ' · ' + String(rows.length + 1).padStart(2, '0'), name = ctx.inventory.find(g => g.id === r.ids[0])!.name
    rows.push({ ids: r.ids, style: r.direction === 2 ? 2 : broadStyle(r.destination), name: T(name.en + number, name.ms + number), occasion: OCCASIONS[r.destination], occasionId: r.destination, directionId: r.direction })
  }
  suggestions.set(ctx, rows)
  return rows
}
/** Orders looks by personal taste. Looks from the other collection are removed first, in validLooks. */
export function prioritize<L>(looks: L[], ctx: Ctx, pieces: (look: L) => Garment[]): L[] {
  const fashion = ctx.fashion
  const value = (look: L) => {
    const all = pieces(look), fit = all.map(g => audienceScore(traits(g).audience, fashion))
    // One clearly mismatched piece matters more than the average.
    return Math.round((Math.min(100, ...fit) * .6 + fit.reduce((a, b) => a + b, 0) / Math.max(1, fit.length) * .4) / 12) + Math.round((tasteScore(ctx.profile, all) - 50) / 12)
  }
  return looks.map((look, i) => ({ look, i, v: value(look) })).sort((a, b) => b.v - a.v || a.i - b.i).map(x => x.look)
}
/** The first Home suggestions. Outfits with the user's own clothes come before the starter outfits. */
export function recipes(ctx: Ctx): OutfitInput[] {
  const pieces = (o: OutfitInput) => o.ids.flatMap(id => ctx.inventory.find(g => g.id === id) ?? [])
  const explain = (o: OutfitInput) => ({ ...o, ...explainLook(pieces(o), scoreLook({ ...o, pieces: pieces(o) }, ctx), o.directionId) })
  const find = (ids: string[]) => ids.flatMap(id => ctx.inventory.find(g => g.id === id) ?? [])
  // Outfits with a matching model photo come first.
  const starters = validLooks(STORIES, ctx, find).sort((a, b) => Number(hasPhoto(b.ids, ctx.fashion)) - Number(hasPhoto(a.ids, ctx.fashion)))
  if (!starters.length) return ownLooks(ctx).slice(0, 4).map(explain)
  const personal = pool(ctx).some(g => g.sample === undefined) ? ownLooks(ctx).filter(o => pieces(o).some(g => g.sample === undefined)).slice(0, 4).map(explain) : []
  const first = [...personal, ...starters], used = new Set(first.map(o => lookKey(o.ids)))
  return first.length >= 4 ? first : [...first, ...ownLooks(ctx).filter(o => !used.has(lookKey(o.ids))).slice(0, 4 - first.length).map(explain)]
}
/** Shows one shopping idea with an owned outfit, or with a library look when the wardrobe has none. */
export function shoppingLook(ctx: Ctx, library: OutfitInput[], all: Garment[], id: number, position: number): OutfitInput {
  const item = CATALOG[id], own = recipes(ctx), find = (ids: string[]) => ids.flatMap(id => all.find(g => g.id === id) ?? []), options = (own.length ? own : validLooks(library, ctx, find)).filter(o => item.type > 1 || !find(o.ids).some(isFull)), base = options[position % Math.max(1, options.length)] ?? { ids: [], style: item.styles[0] }
  const pieces = base.ids.flatMap(key => all.find(g => g.id === key) ?? []).filter(g => g.type !== item.type || isEssential(g)), ids = pieces.map(g => g.id)
  if (pieces.length < 2) return { ids: [], style: base.style, buy: [id], name: item.name, why: item.reason, tip: item.reason, occasion: T('Shop the Look', 'Beli gaya ini') }
  const [a, b] = pieces.map(g => g.name)
  return {
    ids, style: base.style, buy: [id], name: item.name, why: item.reason,
    occasion: T('Shop the Look · ' + STYLES[base.style].en, 'Beli gaya ini · ' + STYLES[base.style].ms),
    tip: T(`Try the ${item.name.en} with ${a.en} and ${b.en}.`, `Cuba ${item.name.ms} dengan ${a.ms} dan ${b.ms}.`),
  }
}

const low = (v: string) => v.charAt(0).toLowerCase() + v.slice(1)
/** Plain reasons built from the score, so the text always matches the actual pieces. */
export function explainLook(pieces: Garment[], score: Score, direction?: number): { why: Text; tip: Text } {
  const by = (k: number) => pieces.find(g => g.type === k), top = by(0), bottom = by(1), shoe = by(2), layer = by(3), extra = by(4)
  if (!top || !shoe) return { why: T('', ''), tip: T('', '') }
  const base = bottom ? T(`${top.name.en} with ${low(bottom.name.en)}`, `${top.name.ms} dengan ${low(bottom.name.ms)}`) : top.name
  const colors: Record<Score['scheme'], Text> = {
    monochromatic: T('stays in one color, in lighter and darker shades', 'kekal dalam satu warna, dengan tona cerah dan gelap'), tonal: T('stays within one color family', 'kekal dalam satu keluarga warna'),
    analogous: T('uses neighboring colors that blend easily', 'menggunakan warna berjiran yang mudah dipadankan'), complementary: T('pairs opposite colors for a lively look', 'memadankan warna bertentangan untuk gaya lebih ceria'),
    neutral: T('keeps a calm neutral base', 'mengekalkan asas neutral yang tenang'), earth: T('sits in warm earth tones', 'berada dalam tona tanah yang hangat'), pastel: T('keeps to soft pastels', 'menggunakan warna pastel yang lembut'),
    contrast: T('plays light against dark', 'menggabungkan warna cerah dan gelap'), mixed: T('mixes several colors', 'mencampurkan beberapa warna'),
  }
  const a = traits(top).fit, b = bottom && traits(bottom).fit, roomy = (f?: string | null) => f === 'Oversized' || f === 'Wide or flared' || f === 'Relaxed'
  const shape = !bottom ? T(`One full piece keeps the line long, and the ${low(shoe.name.en)} finish it.`, `Satu pakaian penuh nampak kemas, dilengkapkan dengan ${low(shoe.name.ms)}.`)
    : a && b && roomy(a) !== roomy(b) ? T(`The ${roomy(a) ? 'looser top balances the neater bottom' : 'neater top balances the fuller bottom'}, and the ${low(shoe.name.en)} finish it.`, `${roomy(a) ? 'Baju longgar mengimbangi bawahan yang kemas' : 'Baju kemas mengimbangi bawahan yang lebar'}, dilengkapkan dengan ${low(shoe.name.ms)}.`)
      : T(`The ${low(shoe.name.en)} finish it.`, `Lengkapkan dengan ${low(shoe.name.ms)}.`)
  const tip = layer ? T(`Wear the ${low(layer.name.en)} open to show the layers underneath.`, `Pakai ${low(layer.name.ms)} terbuka untuk menyerlahkan lapisan dalam.`)
    : direction !== undefined ? DIRECTION_TIPS[direction]
      : extra ? T(`Keep other accessories simple so the ${low(extra.name.en)} stands out.`, `Pilih aksesori lain yang ringkas supaya ${low(extra.name.ms)} menyerlah.`) : T('Try a small front tuck to define the waist.', 'Selitkan sedikit bahagian depan baju.')
  return { why: T(`${base.en} ${colors[score.scheme].en}. ${shape.en}`, `${base.ms} ${colors[score.scheme].ms}. ${shape.ms}`), tip }
}
export const schemeName = (score: Score) => SCHEMES[score.scheme]

/** Describes a Pakai AI result. */
export function planOutfit(ctx: Ctx, ids: string[], buy: number | null): OutfitInput {
  const { destination, direction } = ctx.prefs, pieces = ids.flatMap(id => ctx.inventory.find(g => g.id === id) ?? []), scored = pieces.length ? explainLook(pieces, scoreOutfit(pieces, scoreContext(ctx)), direction) : null
  return {
    ids, style: broadStyle(destination), buy: buy === null ? [] : [buy], name: DIRECTIONS[direction], occasion: OCCASIONS[destination], ...(scored?.why.en ? { why: scored.why } : {}),
    tip: DIRECTION_TIPS[direction], plan: { palette: paletteName(ctx.prefs) }, occasionId: destination, directionId: direction, prefs: ctx.prefs,
  }
}

/** Fills in copy, resolves garments and works out what the active wardrobe lacks. */
export function completeOutfit(raw: OutfitInput, all: Garment[], inventory: Garment[]): Outfit {
  const pieces = raw.ids.map((id): Garment => all.find(g => g.id === id) ?? ghost(id, raw.snapshot))
  const by = (k: number) => pieces.find(g => g.type === k), blank = T('piece', 'item')
  // Names sit inside sentences here, so they start in lower case.
  const named = (k: number) => { const n = by(k)?.name; return n && T(low(n.en), low(n.ms)) }
  const full = pieces.some(isFull), top = named(0) ?? blank, bottom = named(1) ?? blank, shoe = named(2) ?? blank
  const layer = named(3), extra = named(4), style = STYLES[raw.style]
  const why = full ? T(`Wear the ${top.en} on its own and finish with the ${shoe.en}.`, `Pakai ${top.ms} dan lengkapkan dengan ${shoe.ms}.`) : T([
    `The ${top.en} keeps the look relaxed. Pair it with ${bottom.en} and finish with ${shoe.en} for a day out.`,
    `Tuck the ${top.en} into the ${bottom.en} for a clean waistline. The ${shoe.en} keep the finish polished.`,
    `Balance the shape of the ${bottom.en} with a loose ${top.en}. The ${shoe.en} give the look a streetwear feel.`,
    `Start with the ${top.en} and ${bottom.en}. The ${shoe.en} give this evening outfit a distinct finish.`,
  ][raw.style], `Padankan ${top.ms} dengan ${bottom.ms} untuk gaya ${style.ms.toLowerCase()}. Lengkapkan dengan ${shoe.ms}.`)
  const tip = layer ? T(`Wear the ${layer.en} open to show the layers underneath.`, `Pakai ${layer.ms} terbuka untuk menyerlahkan lapisan dalam.`)
    : extra ? T(`Let the ${extra.en} stand out by keeping the other accessories simple.`, `Jadikan ${extra.ms} tumpuan dengan aksesori lain yang ringkas.`)
      : full ? T('Keep the accessories simple so the full set stands out.', 'Pilih aksesori ringkas supaya set penuh menyerlah.') : T('Try a small front tuck to define the waist.', 'Selitkan sedikit bahagian depan baju.')
  const platform = raw.trend ? ' · ' + raw.trend.platform : '', buy = raw.buy ?? []
  return {
    ...raw, buy, pieces, name: raw.name ?? style, occasion: raw.occasion ?? T(style.en + platform, style.ms + platform),
    why: raw.why ?? why, tip: raw.tip ?? tip,
    missing: missingPieces(pieces, inventory),
    count: pieces.length + buy.length,
  }
}
function ghost(id: string, snapshot?: Snapshot[]): Garment {
  const old = snapshot?.find(s => s.id === id)
  return { id, name: old?.name ?? T('Removed item', 'Item dibuang'), type: old?.type ?? 4, color: '#cfc4ca', tag: 0, deleted: true }
}

export const sameLook = (a: { ids: string[]; style: number; buy?: number[] }, b: { ids: string[]; style: number; buy?: number[] }) =>
  a.style === b.style && keyOf(a.ids) === keyOf(b.ids) && (a.buy ?? []).join() === (b.buy ?? []).join()
export const savedToInput = (look: SavedLook): OutfitInput => ({ ...look, savedId: look.id })

/** The two approved AI-generated models. */
export const MODEL_PHOTOS: Record<Fashion, { photo: string; name: Text }> = {
  male: { photo: '/models/male-hd.webp', name: T('Soft Knit & Sand', 'Rajutan Krim') }, female: { photo: '/models/female-hd.webp', name: T('Off-Duty Denim', 'Denim Santai') },
}
/** A photo of a model wearing one exact outfit. `crop` is the place in the original wide sheet, for outfits without their own file. */
export interface ModelPhoto { model: Fashion; ids: string[]; file?: string; crop?: number }
const PHOTOS: ModelPhoto[] = [
  { model: 'male', ids: STORIES[1].ids, file: MODEL_PHOTOS.male.photo }, { model: 'female', ids: STORIES[0].ids, file: MODEL_PHOTOS.female.photo },
  // Golden Hour has none: its photo shows a long shirt, not the puff-sleeve blouse in that outfit.
  { model: 'male', ids: STORIES[2].ids, crop: 2 },
]
/**
 * The model photo for an outfit, found by its exact garment IDs and never by color. Without one, the cover shows the closest photo as labeled inspiration.
 * An outfit with an extra purchase idea has no photo either, because the model does not wear that piece.
 */
export const modelPhoto = (o: { ids: string[]; buy?: number[] }, model: Fashion): ModelPhoto | null => (o.buy?.length ? null : PHOTOS.find(p => p.model === model && lookKey(p.ids) === lookKey(o.ids)) ?? null)
const hasPhoto = (ids: string[], model: Fashion) => !!modelPhoto({ ids }, model)
const position = (i: number, count: number, scale: number) => 100 * ((i + .5) * scale / count - .5) / (scale - 1)
/** Chooses the closest photo in the 4 by 3 sheet of the chosen model, by jacket first and then by top color. */
export function modelCrop(o: Outfit) {
  const shots = [0, 3, 11, 12, 9, 10], colors = ['#aec5df', '#e6d4b8', '#98a88b', '#f6db8a', '#b5161e', '#b69dc6'], top = o.pieces.find(g => g.type === 0), layer = o.pieces.find(g => g.type === 3)?.name.en ?? ''
  let pic = shots.indexOf(top?.sample ?? -1)
  if (pic < 0) pic = colors.map((c, i) => ({ i, d: distance(top?.color ?? colors[0], c) })).sort((a, b) => a.d - b.d)[0].i
  if (/denim|jean/i.test(layer)) pic = pic === 4 ? 6 : pic === 2 ? 8 : 7
  else if (/leather|biker/i.test(layer)) pic = pic === 5 ? 9 : 10
  else if (/coat|trench|parka/i.test(layer) || o.buy.includes(7)) pic = 11
  const col = pic % 4, row = Math.floor(pic / 4)
  return { '--fx': position(col, 4, 4.064) + '%', '--fy': position(row, 3, 3.048) + '%', '--cx': position(col, 4, 4.926) + '%' }
}
export const searchUrl = (query: string) => 'https://www.google.com/search?q=' + encodeURIComponent(query)
