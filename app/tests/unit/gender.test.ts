/** The collection rule: no recommendation may ever contain a piece from the other collection. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SAMPLE_GARMENTS } from '@/lib/data/garments'
import { readLibrary } from '@/lib/data/library'
import { SAMPLE_LOOKS, SAMPLE_TRENDS } from '@/lib/data/samples'
import { PRESETS } from '@/lib/data/presets'
import { CATALOG } from '@/lib/data/catalog'
import { canReplace, checkAudience, genderFromWords, genderOf, isGenderCompatible, isModest, missingPieces, suitsSelection, toMetadata, validateOutfit } from '@/lib/eligible'
import { EMPTY_LABELS, inferLabels, type Labels } from '@/lib/labels'
import { migrateGarment } from '@/lib/migrate'
import { DEFAULT_PREFS, buildLook, closetPalette, completeOutfit, isValidOutfit, mergeIdeas, nextLook, ownLooks, pool, rankLooks, recipes, shoppingIds, shoppingLook, validLooks, type Ctx } from '@/lib/matching'
import { SHOTS, closestShot, modelPhoto } from '@/lib/models'
import type { GarmentRecord } from '@/lib/db'
import type { Category, Fashion, Garment, OutfitInput, Tag } from '@/lib/types'

const both = (en: string) => ({ en, ms: en })
const make = (id: string, name: string, type: Category, audience: Labels['audience'], color = '#777777', more: Partial<Labels> = {}): Garment => {
  const tag = (audience ?? 0) as Tag
  return { id, name: both(name), type, color, tag, labels: { ...inferLabels({ name: both(name), type, tag }), subtype: both(name.split(' ').at(-1)!), audience, sleeve: 'long', ...more } }
}
const KINDS = [['shirt', 'trousers', 'loafers', 'jacket', 'bag'], ['kemeja shirt', 'chinos', 'derby shoes', 'blazer', 'watch'], ['tunic', 'wide trousers', 'flats', 'cardigan', 'handbag']]
const COLORS = ['#f3e2a0', '#1f2a44', '#f4efe6', '#7a1f2b', '#6b7a5e', '#222222', '#c9a27a', '#8aa4c8']
const batch = (prefix: string, n: number, audience: Tag) => Array.from({ length: n }, (_, i) => make(prefix + i, `${prefix} ${KINDS[audience][i % 5]}`, (i % 5) as Category, audience, COLORS[(i * 3 + audience) % 8]))
const MIXED = [...batch('m', 100, 1), ...batch('f', 100, 2), ...batch('u', 20, 0)]
const ctx = (fashion: Fashion, inventory = MIXED, change: Partial<Ctx> = {}, prefs: Partial<Ctx['prefs']> = {}): Ctx => ({ inventory, pin: null, fashion, ...change, prefs: { ...DEFAULT_PREFS, ...prefs } })
const other = { male: 'female', female: 'male' } as const
const genders = (ids: string[], all: Garment[]) => ids.map(id => genderOf(all.find(g => g.id === id)!))
/** Every list of outfits the app can recommend. */
const everything = (c: Ctx): string[][] => {
  const ideas = mergeIdeas(c, rankLooks(c).slice(0, 1).map(r => ({ ids: r.ids }))).map(i => i.ids), first = buildLook(c)
  return [...rankLooks(c, 40).map(r => r.ids), ...ownLooks(c).map(o => o.ids), ...recipes(c).map(o => o.ids), ...shoppingIds(c).map((id, i) => shoppingLook(c, [], c.inventory, id, i).ids), ...ideas, nextLook(c, [first], first)]
}

describe('a mixed wardrobe of 100 male, 100 female and 20 unisex pieces', () => {
  it.each(['male', 'female'] as const)('gives %s exactly 120 pieces to style', fashion => {
    const rule = MIXED.filter(g => isGenderCompatible({ gender: genderOf(g) }, fashion))
    expect(rule).toHaveLength(120)
    expect(pool(ctx(fashion))).toHaveLength(120)
    expect(MIXED).toHaveLength(220)
  })
  it.each(['male', 'female'] as const)('never recommends the other collection to %s in any occasion, style or weather', fashion => {
    let outfits = 0
    for (let destination = 0; destination < 7; destination++) for (let weather = 0; weather < 4; weather++) {
      const c = ctx(fashion, MIXED, {}, { destination, weather, direction: destination % 6, palette: weather })
      for (const ids of [...rankLooks(c).map(r => r.ids), nextLook(c, [buildLook(c)], buildLook(c))]) { outfits++; expect(genders(ids, MIXED)).not.toContain(other[fashion]) }
    }
    for (const ids of everything(ctx(fashion))) { outfits++; expect(genders(ids, MIXED)).not.toContain(other[fashion]) }
    expect(outfits).toBeGreaterThan(400)
  })
  it('uses unisex pieces for both', () => {
    const basics = MIXED.filter(g => genderOf(g) === 'unisex')
    for (const fashion of ['male', 'female'] as const) expect(buildLook(ctx(fashion, basics))).toHaveLength(4)
  })
  it('gives new results after switching', () => {
    const male = buildLook(ctx('male')), female = buildLook(ctx('female')), again = buildLook(ctx('male'))
    expect(male).toEqual(again)
    expect(genders(male, MIXED)).toContain('male')
    expect(genders(female, MIXED)).toContain('female')
  })
})
describe('a wardrobe with only the other collection', () => {
  it.each([['male', 'f'], ['female', 'm']] as const)('recommends nothing to %s instead of a wrong fallback', (fashion, prefix) => {
    const c = ctx(fashion, MIXED.filter(g => g.id.startsWith(prefix)))
    expect(buildLook(c)).toEqual([])
    expect(ownLooks(c)).toEqual([])
    expect(recipes(c)).toEqual([])
    expect(closetPalette(c)).toEqual([])
    expect(shoppingLook(c, [], c.inventory, shoppingIds(c)[0], 0).ids).toEqual([])
  })
  it('ignores a fixed piece from the other collection', () => expect(genders(buildLook(ctx('male', MIXED, { pin: 'f0' })), MIXED)).not.toContain('female'))
})
describe('color never overrides the collection', () => {
  const men = [make('t', 'Charcoal shirt', 0, 1, '#333333'), make('b', 'Black trousers', 1, 1, '#111111'), make('s', 'Black loafers', 2, 1, '#111111')]
  const women = [make('ft', 'Butter yellow tunic', 0, 2, '#f3e2a0'), make('fb', 'Beige trousers', 1, 2, '#d8c3a5'), make('fs', 'Beige flats', 2, 2, '#d8c3a5')]
  it('keeps the plain male outfit when a female piece matches the palette perfectly', () => {
    const c = ctx('male', [...men, ...women], {}, { custom: true, swatches: ['#f3e2a0', '#d8c3a5', '#d8c3a5', '#f3e2a0'], rule: 0 })
    expect(buildLook(c)).toEqual(['t', 'b', 's'])
    expect(closetPalette(c)).toEqual(['#333333', '#111111', '#111111'])
  })
  it('rejects a mixed Gemini outfit', () => {
    const rules = { pin: null, extras: 1 as const, shoe: 0, gender: 'male' as const, modest: true }
    expect(isValidOutfit(['t', 'b', 's'], [...men, ...women], rules)).toBe(true)
    expect(isValidOutfit(['ft', 'b', 's'], [...men, ...women], rules)).toBe(false)
  })
})
describe('unknown classifications', () => {
  const unknown = make('x', 'Mystery shirt', 0, null), rest = [make('b', 'Trousers', 1, 0), make('s', 'Loafers', 2, 0)]
  it.each(['male', 'female'] as const)('waits for a check before %s recommendations', fashion => {
    const c = ctx(fashion, [unknown, ...rest])
    expect(everything(c).flat()).not.toContain('x')
    expect(validateOutfit(['x', 'b', 's'], [unknown, ...rest], { gender: fashion, modest: true })).toContain('unreviewed')
  })
  it('reads clear words, never colors, and keeps contradictions unknown', () => {
    expect([genderFromWords('Pink cotton shirt'), genderFromWords('Blue trousers')]).toEqual([null, null])
    expect([genderFromWords('Satin blouse'), genderFromWords('Silk necktie'), genderFromWords('Shawl collar cardigan'), genderFromWords('Tie-dye tee')]).toEqual([2, 1, null, null])
    expect([checkAudience(1, 'Pleated skirt'), checkAudience(0, 'Pleated skirt'), checkAudience(1, 'Oxford shirt')]).toEqual([null, 2, 1])
  })
})
describe('Butter Yellow', () => {
  const trend = SAMPLE_TRENDS.find(t => t.name.en === 'Butter yellow')!, golden = PRESETS.find(p => p.library === 'preset-golden-hour')!, find = (ids: string[]) => ids.flatMap(id => SAMPLE_GARMENTS.find(g => g.id === id) ?? [])
  it('marks the blouse, skirt and pink bag as female', () => expect(['s12', 's15', 's16', 's24'].map(id => genderOf(find([id])[0]))).toEqual(Array(4).fill('female')))
  it('is never offered to a male user, on any screen', () => {
    const c = ctx('male', SAMPLE_GARMENTS)
    expect(validLooks([trend, golden], c, find)).toEqual([])
    expect(everything(c).flat()).not.toContain('s12')
    expect(validLooks<OutfitInput>([...SAMPLE_LOOKS, ...SAMPLE_TRENDS], c, find).flatMap(o => o.ids)).not.toContain('s12')
  })
  it('never uses a model photo that shows other clothes', () => {
    for (const model of ['male', 'female'] as const) for (const look of [trend, golden]) expect(modelPhoto(look, model)).toBeNull()
  })
  it('is available for female outfits when full coverage is off', () => {
    expect(validLooks([golden], ctx('female', SAMPLE_GARMENTS, { modest: false }), find)).toHaveLength(1)
    expect(validLooks([golden], ctx('female', SAMPLE_GARMENTS), find)).toHaveLength(0)
  })
  it('does not count a male butter yellow tee as the female blouse', () => {
    const tee = make('mt', 'Butter blouse', 0, 1, find(['s12'])[0].color, { subtype: both('Blouse'), fit: 'Regular' })
    expect(completeOutfit(golden, [...SAMPLE_GARMENTS, tee], [tee, ...find(['s16', 's17', 's24'])]).missing).toEqual(['s12'])
  })
})
describe('model photos', () => {
  const library = readLibrary(JSON.parse(readFileSync('public/catalog/catalog.json', 'utf8'))), labels = JSON.parse(readFileSync('public/catalog-labels.json', 'utf8')) as Record<string, Labels>
  const all: Garment[] = [...SAMPLE_GARMENTS, ...library.garments.map(g => ({ ...g, labels: labels[g.id] }))], find = (ids: string[]) => ids.flatMap(id => all.find(g => g.id === id) ?? [])
  const preset = (name: string) => PRESETS.find(p => p.library === 'preset-' + name)!
  it('match by exact pieces and model only', () => {
    expect(modelPhoto(preset('soft-knit'), 'male')?.file).toBe('/models/male-hd.webp')
    expect(modelPhoto(preset('off-duty'), 'female')?.file).toBe('/models/female-hd.webp')
    expect(modelPhoto(preset('soft-knit'), 'female')).toBeNull()
    expect(modelPhoto({ ids: preset('soft-knit').ids.slice(0, 3) }, 'male')).toBeNull()
    expect(modelPhoto({ ids: preset('soft-knit').ids, buy: [1] }, 'male')).toBeNull()
  })
  it('gives each model at least four real outfits, all valid for that collection', () => {
    for (const fashion of ['male', 'female'] as const) {
      const shown = PRESETS.filter(p => modelPhoto(p, fashion))
      expect(shown.length).toBeGreaterThanOrEqual(4)
      for (const p of shown) expect([p.library, validateOutfit(p.ids, find(p.ids), { gender: fashion, modest: false })]).toEqual([p.library, []])
    }
  })
  it('opens a complete outfit for the right collection from each Home photo', () => {
    for (const [name, gender] of [['polo-denim', 'male'], ['off-duty', 'female']] as const) expect(validateOutfit(preset(name).ids, find(preset(name).ids), { gender, modest: true })).toEqual([])
  })
  it('agrees with the colors of the clothes in every exact sheet photo', () => {
    for (const fashion of ['male', 'female'] as const) for (const p of PRESETS) {
      const shot = modelPhoto(p, fashion)?.shot
      if (shot !== undefined) expect([p.library, closestShot(find(p.ids), fashion)]).toEqual([p.library, shot])
    }
  })
  it('never shows the man with a handbag, ballet flats or a women’s cardigan', () => {
    expect(SHOTS.male.map(s => s.shot)).not.toEqual(expect.arrayContaining([0]))
    for (const bad of [0, 3, 5, 9]) expect(SHOTS.male.some(s => s.shot === bad)).toBe(false)
    const used = new Set(library.looks.filter(o => o.tag === 1).map(o => closestShot(find(o.ids), 'male')))
    for (const bad of [0, 3, 5, 9]) expect(used.has(bad)).toBe(false)
  })
  it('shows a long skirt for every baju kurung', () => {
    for (const o of library.looks.filter(o => find(o.ids).some(g => g.labels?.full))) expect(SHOTS.female.find(s => s.shot === closestShot(find(o.ids), 'female'))!.skirt).toBe(true)
  })
  it('derives title pieces, palette and count from the same IDs', () => {
    const o = completeOutfit(preset('soft-knit'), all, all)
    expect(o.pieces.map(p => p.id)).toEqual(preset('soft-knit').ids)
    expect(o.count).toBe(4)
  })
})
describe('the 25 preset clothes', () => {
  const list = JSON.parse(readFileSync('../dataset/presets.json', 'utf8')) as { id: string; collection: string; image: string; appId: string }[]
  it('have the same collection in the app and in the dataset', () => {
    for (const g of SAMPLE_GARMENTS) {
      const sold = list.filter(p => p.appId === g.id).map(p => p.collection).sort()
      expect([g.name.en, sold]).toEqual([g.name.en, genderOf(g) === 'female' ? ['Women'] : ['Men', 'Women']])
    }
  })
  it('have a photo in the matching folder', () => { for (const p of list) { expect(p.image.startsWith(p.collection + '/')).toBe(true); expect(readFileSync('../dataset/' + p.image).length).toBeGreaterThan(1000) } })
  it('are never suggested as owned clothes', () => {
    const o = completeOutfit(PRESETS[0], SAMPLE_GARMENTS, [])
    expect(o.missing).toHaveLength(4)
    expect(recipes(ctx('male', []))).toEqual([])
  })
})
describe('ready in closet', () => {
  const need = [make('a', 'Yellow shirt', 0, 1, '#f3e2a0'), make('b', 'Beige trousers', 1, 1, '#d8c3a5'), make('c', 'White sneakers', 2, 1, '#ffffff'), make('d', 'Brown belt', 4, 1, '#6b4a2b')]
  const missing = (owned: Garment[]) => missingPieces(need, owned)
  it('needs every exact piece', () => {
    expect(missing(need)).toEqual([])
    expect(missing([need[0], need[2], need[3]])).toEqual(['b'])
  })
  it.each([
    ['the other collection', make('z', 'Beige trousers', 1, 2, '#d8c3a5')], ['an unknown collection', make('z', 'Beige trousers', 1, null, '#d8c3a5')], ['another color', make('z', 'Black trousers', 1, 1, '#111111')],
    ['another kind', make('z', 'Beige shorts', 1, 1, '#d8c3a5')], ['another cut', make('z', 'Beige trousers', 1, 1, '#d8c3a5', { fit: 'Wide or flared' })], ['another category', make('z', 'Beige trousers', 3, 1, '#d8c3a5')],
  ])('does not accept %s', (_, piece) => expect(missing([need[0], need[2], need[3], piece])).toEqual(['b']))
  it('accepts a true equivalent once only', () => {
    const twin = make('z', 'Beige trousers', 1, 1, '#d6c2a4')
    expect(canReplace(twin, need[1])).toBe(true)
    expect(missing([need[0], need[2], need[3], twin])).toEqual([])
    expect(missingPieces([need[1], make('b2', 'Beige trousers', 1, 1, '#d8c3a5')], [twin])).toEqual(['b2'])
  })
  it('reports 3 of 4 for one missing piece', () => {
    const o = completeOutfit({ ids: need.map(g => g.id), style: 0 }, need, [need[0], need[2], need[3]])
    expect([o.count - o.missing.length, o.count, o.missing]).toEqual([3, 4, ['b']])
  })
})
describe('Malaysian modest outfits', () => {
  const covered = [make('t', 'Long tunic', 0, 2), make('b', 'Wide trousers', 1, 2), make('s', 'Beige flats', 2, 2), make('h', 'Bawal hijab', 4, 2), make('k', 'Long socks', 4, 2)]
  const bare = [make('x1', 'Sleeveless top', 0, 2, '#ffffff', { sleeve: 'none' }), make('x2', 'Mini skirt', 1, 2, '#ffffff', { length: 'short' }), make('x3', 'Slim jeans', 1, 2, '#ffffff', { fit: 'Slim' })]
  it('uses covering pieces and finishes with hijab and socks', () => {
    for (const weather of [0, 1, 2, 3]) expect(buildLook(ctx('female', [...covered, ...bare], {}, { weather })).sort()).toEqual(['b', 'h', 'k', 's', 't'])
  })
  it('can be turned off and never limits male outfits', () => {
    expect(pool(ctx('female', [...covered, ...bare], { modest: false }))).toHaveLength(8)
    expect(pool(ctx('male', [make('m', 'Slim shorts', 1, 1)]))).toHaveLength(1)
  })
  it('reads coverage from labels first', () => {
    expect(isModest(make('a', 'Mini skirt', 1, 2, '#ffffff', { modest: true }))).toBe(true)
    expect(bare.map(isModest)).toEqual([false, false, false])
  })
})
describe('saved data', () => {
  const record = (change: Partial<GarmentRecord>): GarmentRecord => ({ id: 'r', name: both('Shirt'), type: 0, color: '#ffffff', tag: 0, photo: new Blob(['x']), createdAt: 1, ...change })
  it('keeps the choice of an older piece and asks about an unclear one', () => {
    expect(migrateGarment(record({ tag: 1 })).labels).toMatchObject({ audience: 1, edited: ['audience'] })
    expect(migrateGarment(record({})).labels!.audience).toBeNull()
    expect(migrateGarment(record({ name: both('Navy skirt') }))).toMatchObject({ tag: 2, labels: { audience: 2 } })
  })
  it('corrects a clear mistake but never a manual correction', () => {
    const labels = { ...EMPTY_LABELS, audience: 0 as const, by: 'gemini' as const }, name = both('Satin blouse')
    expect(migrateGarment(record({ name, labels })).labels!.audience).toBe(2)
    const manual = record({ name, labels: { ...labels, edited: ['audience'] } })
    expect(migrateGarment(manual)).toBe(manual)
  })
  it('gives the same result when it runs again', () => {
    const once = migrateGarment(record({ name: both('Navy skirt') }))
    expect(migrateGarment(once)).toBe(once)
    expect(once.photo.size).toBe(1)
  })
  it('hides saved outfits from the other collection without changing them', () => {
    expect(suitsSelection([make('a', 'Blouse', 0, 2)], 'male')).toBe(false)
    expect(suitsSelection([make('a', 'Shirt', 0, 0), make('b', 'Mystery', 1, null)], 'male')).toBe(true)
  })
})
describe('the published library', () => {
  const library = readLibrary(JSON.parse(readFileSync('public/catalog/catalog.json', 'utf8'))), labels = JSON.parse(readFileSync('public/catalog-labels.json', 'utf8')) as Record<string, Labels>
  const all = library.garments.map(g => ({ ...g, labels: labels[g.id] })), byId = new Map(all.map(g => [g.id, g])), find = (ids: string[]) => ids.flatMap(id => byId.get(id) ?? [])
  it('has 160 male and 160 female pieces', () => expect([1, 2].map(tag => all.filter(g => g.labels.audience === tag && g.tag === tag).length)).toEqual([160, 160]))
  it.each(['male', 'female'] as const)('gives %s only valid outfits, and no outfit suits both', fashion => {
    const c = ctx(fashion, []), looks = [...library.looks, ...library.trends], valid = validLooks(looks, c, find), names = new Set(valid.map(o => o.library))
    expect(valid.length).toBeGreaterThanOrEqual(80)
    expect(validLooks(looks, ctx(other[fashion], []), find).filter(o => names.has(o.library))).toEqual([])
  })
  it('passes the final check for every published outfit', () => {
    for (const look of [...library.looks, ...library.trends]) expect([look.library, validateOutfit(look.ids, find(look.ids), { gender: look.tag === 1 ? 'male' : 'female', modest: true })]).toEqual([look.library, []])
  })
  it('describes each piece in the shared record', () => expect(toMetadata(all[0], 'library')).toMatchObject({ id: all[0].id, gender: 'male', category: 'tops', source: 'library', classificationConfidence: 1 }))
  it('only offers shopping ideas from the selected collection', () => {
    for (const fashion of ['male', 'female'] as const) for (const id of shoppingIds(ctx(fashion, []))) expect(CATALOG[id].gender).not.toBe(other[fashion])
  })
})
