import { describe, expect, it } from 'vitest'
import { CATALOG } from '@/lib/data/catalog'
import { SAMPLE_GARMENTS } from '@/lib/data/garments'
import { DEFAULT_PREFS, buildLook, completeOutfit, isValidOutfit, mergeIdeas, missingSlots, nextLook, ownLooks, rankLooks, recipes, shoppingIds, shoppingLook, upgradeId, type Ctx } from '@/lib/matching'
import { EMPTY_LABELS } from '@/lib/labels'
import type { Category, Garment, Tag } from '@/lib/types'

const own = (id: string, name: string, type: Category, color = '#777777', tag: Tag = 0): Garment => ({ id, name: { en: name, ms: name }, type, color, tag })
const uploads = [own('u1', 'Blue shirt', 0), own('u2', 'Black trousers', 1), own('u3', 'White sneakers', 2), own('u4', 'Gold watch', 4), own('u5', 'Grey hoodie', 0)]
const ctx = (change: Partial<Ctx> = {}, prefs: Partial<Ctx['prefs']> = {}): Ctx => ({ inventory: SAMPLE_GARMENTS, pin: null, preference: 0, ...change, prefs: { ...DEFAULT_PREFS, ...prefs } })
const typeOf = (id: string) => [...SAMPLE_GARMENTS, ...uploads].find(g => g.id === id)!.type

describe('preferences', () => {
  it('starts on Office & Pitch, Minimalist, My Closet Only', () => expect(DEFAULT_PREFS).toMatchObject({ destination: 2, direction: 1, upgrade: 0 }))
  it('starts with a polished office outfit', () => {
    const [best] = rankLooks(ctx())
    expect(best.ids).toEqual(expect.arrayContaining(['s4', 's5']))
    expect(best.score.total).toBeGreaterThanOrEqual(80)
  })
  for (const [label, inventory] of [['samples', SAMPLE_GARMENTS], ['uploads', uploads]] as const)
    it(`builds a complete look for all 7 x 6 x 2 combinations with ${label}`, () => {
      let checked = 0
      for (let destination = 0; destination < 7; destination++) for (let direction = 0; direction < 6; direction++) for (const upgrade of [0, 1] as const) {
        const c = ctx({ inventory }, { destination, direction, upgrade }), ids = buildLook(c), extra = upgradeId(c)
        expect(isValidOutfit(ids, inventory, { pin: null, extras: 1, shoe: 0 })).toBe(true)
        if (upgrade) expect(inventory.some(g => CATALOG[extra!].owned.test(g.name.en))).toBe(false)
        else expect(extra).toBeNull()
        checked++
      }
      expect(checked).toBe(84)
    })
})
describe('wardrobe isolation', () => {
  it('never mixes samples into an uploads-only look', () => {
    const c = ctx({ inventory: uploads })
    expect([...buildLook(c), ...ownLooks(c).flatMap(o => o.ids), ...recipes(c).flatMap(o => o.ids)].every(id => id.startsWith('u'))).toBe(true)
  })
  it('does not count library pieces as owned', () => expect(completeOutfit({ ids: ['s0', 's1', 's2'], style: 0 }, [...SAMPLE_GARMENTS, ...uploads], uploads).missing).toEqual(['s0', 's1', 's2']))
  it('reports every required slot for an empty wardrobe', () => {
    const c = ctx({ inventory: [] })
    expect(missingSlots(buildLook(c), [])).toEqual([0, 1, 2])
    expect(ownLooks(c)).toEqual([])
    expect(recipes(c)).toEqual([])
  })
})
describe('styling rules', () => {
  it('puts the pinned item ahead of every filter', () => {
    for (const g of SAMPLE_GARMENTS) for (const weather of [0, 1, 2, 3])
      expect(buildLook(ctx({ pin: g.id, preference: 1 }, { weather, extras: 0, shoe: 1 }))).toContain(g.id)
  })
  it('honors accessories off, footwear and preference tags', () => {
    expect(buildLook(ctx({}, { extras: 0 })).map(typeOf)).toEqual([0, 1, 2])
    expect(['s2', 's18', 's19']).toContain(buildLook(ctx({}, { shoe: 1 }))[2])
    expect(['s5', 's17', 's20']).toContain(buildLook(ctx({}, { shoe: 2 }))[2])
    expect(buildLook(ctx({ preference: 2 }))).not.toContain('s8')
    expect(buildLook(ctx({ preference: 1 }))).toContain('s8')
  })
  it('adds outerwear for cool and rainy weather', () => { for (const weather of [2, 3]) expect(buildLook(ctx({}, { weather })).map(typeOf)).toContain(3) })
  it('changes the outfit on Try another combination', () => {
    const c = ctx(), seen = [buildLook(c)]
    for (let i = 0; i < 12; i++) seen.push(nextLook(c, seen, seen.at(-1)!))
    expect(new Set(seen.map(ids => ids.join())).size).toBe(13)
  })
  it('never suggests a duplicate upgrade', () => {
    const all = CATALOG.map((c, i) => own('o' + i, c.name.en, c.type))
    expect(upgradeId(ctx({ inventory: all }, { upgrade: 1 }))).toBeNull()
    expect(shoppingIds(ctx({ inventory: [own('b', 'Navy blazer', 3)] }))).not.toContain(3)
  })
})
describe('Gemini reply validation', () => {
  const rules = { pin: null, extras: 1 as const, shoe: 0 }, all = uploads
  it.each([
    ['an invented piece', ['u1', 'u2', 'x9'], rules], ['two tops', ['u1', 'u5', 'u2', 'u3'], rules], ['a repeated id', ['u1', 'u1', 'u2', 'u3'], rules],
    ['missing shoes', ['u1', 'u2'], rules], ['an ignored pin', ['u1', 'u2', 'u3'], { ...rules, pin: 'u5' }], ['an accessory when off', ['u1', 'u2', 'u3', 'u4'], { ...rules, extras: 0 as const }],
    ['the wrong footwear', ['u1', 'u2', 'u3'], { ...rules, shoe: 2 }],
  ])('rejects %s', (_, ids, r) => expect(isValidOutfit(ids, all, r)).toBe(false))
  it('accepts a valid outfit', () => expect(isValidOutfit(['u1', 'u2', 'u3', 'u4'], all, rules)).toBe(true))
})
describe('dresses and full sets', () => {
  const dress: Garment = { ...own('d1', 'Batik dress', 0), labels: { ...EMPTY_LABELS, group: 5, full: true, formality: 7, occasions: [0, 5], aesthetics: [14, 1] } }
  it('replaces the bottoms and needs only shoes', () => {
    const c = ctx({ inventory: [dress, uploads[2]] })
    expect(buildLook(c)).toEqual(['d1', 'u3'])
    expect(missingSlots(['d1', 'u3'], c.inventory)).toEqual([])
    expect(isValidOutfit(['d1', 'u3'], c.inventory, { pin: null, extras: 1, shoe: 0 })).toBe(true)
  })
  it('is never combined with bottoms', () => expect(isValidOutfit(['d1', 'u2', 'u3'], [dress, ...uploads], { pin: null, extras: 1, shoe: 0 })).toBe(false))
})
describe('a preference that differs from the wardrobe', () => {
  const female = [own('f1', 'Yellow blouse', 0, '#f9f1b5', 2), own('f2', 'Navy skirt', 1, '#2c3440', 2), own('f3', 'Red flats', 2, '#a42426', 2), own('f4', 'Pink bag', 4, '#e2b2b3', 2)]
  it('still accepts and builds outfits from the clothes the user owns', () => {
    const c = ctx({ inventory: female, preference: 1, fashion: 'male' })
    expect(buildLook(c).slice(0, 3)).toEqual(['f1', 'f2', 'f3'])
    expect(rankLooks(c)[0].score.total).toBeGreaterThan(50)
    expect(isValidOutfit(['f1', 'f2', 'f3', 'f4'], female, { pin: null, extras: 1, shoe: 0 })).toBe(true)
  })
})
describe('combining Gemini with local rules', () => {
  it('puts a clearly stronger local outfit ahead of a weak idea', () => {
    const c = ctx({}, { destination: 0, direction: 3 }), ideas = mergeIdeas(c, [{ ids: ['s9', 's14', 's19'] }])
    expect(ideas[0].by).toBe('local')
    expect(ideas.map(i => i.by)).toContain('gemini')
  })
  it('keeps a strong Gemini idea first', () => {
    const c = ctx(), best = rankLooks(c)[0].ids
    expect(mergeIdeas(c, [{ ids: best, why: { en: 'x', ms: 'x' } }])[0]).toMatchObject({ by: 'gemini', ids: best })
  })
})
describe('collections', () => {
  it('shows a shopping idea with own clothes, a library look or alone', () => {
    const empty = ctx({ inventory: [] }), library = [{ library: 'o1', ids: ['s0', 's1', 's2'], style: 0 }]
    expect(shoppingLook(ctx({ inventory: uploads }), library, [...SAMPLE_GARMENTS, ...uploads], 3, 0).ids.every(id => id.startsWith('u'))).toBe(true)
    expect(shoppingLook(empty, library, SAMPLE_GARMENTS, 3, 0)).toMatchObject({ ids: ['s0', 's1', 's2'], buy: [3] })
    expect(shoppingLook(empty, [], [], 3, 0)).toMatchObject({ ids: [], buy: [3] })
  })
  it('keeps a removed garment readable from its snapshot', () => {
    const o = completeOutfit({ ids: ['gone', 'u2', 'u3'], style: 0, snapshot: [{ id: 'gone', name: { en: 'Old tee', ms: 'Baju lama' }, type: 0 }] }, uploads, uploads)
    expect(o.pieces[0]).toMatchObject({ deleted: true, type: 0, name: { en: 'Old tee' } })
    expect(o.missing).toEqual(['gone'])
  })
})
