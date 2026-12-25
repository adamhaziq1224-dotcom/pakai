import { describe, expect, it } from 'vitest'
import { distinct, readItem } from '@/lib/analysis'
import { colorScheme, family } from '@/lib/color'
import { edit, inferLabels, toCheck, traits } from '@/lib/labels'
import { EMPTY_PROFILE, applyCorrections, learn, learnCorrections, tasteScore } from '@/lib/profile'
import { accessoryScore, audienceScore, outfitAudience, scoreOutfit } from '@/lib/scoring'
import { SAMPLE_GARMENTS } from '@/lib/data/garments'
import { isValidOutfit } from '@/lib/matching'
import { fromWire, toWire } from '@/lib/wire'
import type { Garment } from '@/lib/types'
import { analysis } from './fixtures'

const sure = analysis().confidence, piece = (id: string) => SAMPLE_GARMENTS.find(g => g.id === id)!
const garment = (change: Parameters<typeof analysis>[0], id = 'x'): Garment => { const { name, type, color, tag, labels } = readItem(analysis(change)); return { id, name, type, color, tag, labels } }

describe('reading a Gemini result', () => {
  it('stores every field and flags only the unsure one', () => {
    const { name, type, color, labels } = readItem(analysis())
    expect([name.en, type, color]).toEqual(['Oversized Oxford shirt', 0, '#a9c7e8'])
    expect(labels).toMatchObject({ audience: 0, material: 'Cotton', pattern: 'Striped', fit: 'Oversized', aesthetics: [1, 3], occasions: [1, 2, 3], weather: [0, 1], formality: 6, by: 'gemini' })
    expect(toCheck(labels)).toEqual(['material'])
  })
  it('keeps coverage and rejects a collection that contradicts the item', () => {
    expect(readItem(analysis({ sleeveLength: 'Sleeveless', garmentLength: 'Midi', modestCompatible: false })).labels).toMatchObject({ sleeve: 'none', length: 'midi', modest: false })
    expect(readItem(analysis({ name: { en: 'Navy skirt', ms: 'Skirt' }, genderCategory: 'Male' }))).toMatchObject({ tag: 0, labels: { audience: null } })
  })
  it('turns guesses into unknown', () => {
    const { labels, tag } = readItem(analysis({ genderCategory: 'Male', material: 'Silk', confidence: { ...sure, genderCategory: .55, material: .3, fit: .2 } }))
    expect(labels).toMatchObject({ audience: null, material: null, fit: null })
    expect(tag).toBe(0)
    expect(toCheck(labels)).toEqual(expect.arrayContaining(['audience', 'material', 'fit']))
  })
  it('places dresses and traditional sets in the right slot', () => {
    expect(garment({ category: 'Dresses', wornAs: 'full_body' })).toMatchObject({ type: 0, labels: { group: 5, full: true } })
    expect(garment({ category: 'Traditional wear', wornAs: 'full_body' })).toMatchObject({ type: 0, labels: { group: 6, full: true } })
    expect(garment({ category: 'Traditional wear', wornAs: 'bottom' })).toMatchObject({ type: 1, labels: { full: false } })
    expect(garment({ category: 'Footwear', wornAs: 'top' }).type).toBe(2)
  })
  it('ignores the fit of shoes and accessories', () => expect(toCheck(readItem(analysis({ category: 'Footwear', wornAs: 'footwear', fit: 'Unknown', material: 'Leather', confidence: { ...sure, material: .9, fit: 0 } })).labels)).toEqual([]))
  it('treats two different garments in the same area as separate', () => expect(distinct([analysis(), analysis({ category: 'Outerwear' }), analysis()])).toHaveLength(2))
})
describe('corrections', () => {
  const labels = readItem(analysis()).labels
  it('keeps a corrected field certain', () => expect(toCheck(edit(labels, 'material', { material: 'Linen' }))).toEqual([]))
  it('applies an earlier gender category correction to the same kind of item', () => {
    const p = learnCorrections(EMPTY_PROFILE, edit(labels, 'audience', { audience: 2 }))
    expect(p.counts.corrected).toBe(1)
    const next = applyCorrections(p, labels)
    expect(next.audience).toBe(2)
    expect(toCheck(next)).toContain('audience')
  })
})
describe('older pieces without labels', () => {
  it('get a weak guess from the name and stay unmarked', () => {
    const old: Garment = { id: 'o', name: { en: 'Striped linen shirt', ms: 'Kemeja' }, type: 0, color: '#ffffff', tag: 0 }
    expect(inferLabels(old)).toMatchObject({ pattern: 'Striped', material: 'Linen', by: 'rules', audience: null })
    expect(old.labels).toBeUndefined()
  })
  it('survive the trip to the server without a photo', () => {
    const sent = toWire({ ...piece('s0'), photo: 'blob:secret' })
    expect(JSON.stringify(sent)).not.toContain('blob:')
    expect(traits(fromWire(sent))).toMatchObject({ pattern: 'Striped', fit: 'Oversized' })
  })
})
describe('color systems', () => {
  it.each([
    ['neutral', ['#808080', '#a0a0a0']], ['contrast', ['#ffffff', '#111111']], ['monochromatic', ['#1f3f7a', '#9bb8ea']], ['analogous', ['#2f5fae', '#2f9a7e']], ['complementary', ['#2f5fae', '#c47a1e']],
    ['earth', ['#8a5a34', '#c9a77a']], ['pastel', ['#f3c6d3', '#c9d8f5']], ['mixed', ['#d01020', '#10a040', '#2040d0']],
  ])('recognizes %s', (scheme, colors) => expect(colorScheme(colors).scheme).toBe(scheme))
  it('scores a clash below every named system', () => expect(colorScheme(['#d01020', '#10a040', '#2040d0']).score).toBeLessThan(60))
  it('names color families', () => expect(['#111111', '#f5efe4', '#7b4a2c', '#b5161e', '#eeb9bd', '#48668a', '#315d46'].map(family)).toEqual(['black', 'white', 'brown', 'red', 'pink', 'blue', 'green']))
})
describe('outfit score', () => {
  const set = (...ids: string[]) => ids.map(piece)
  it('stays between 0 and 100 and follows the weights', () => {
    const s = scoreOutfit(set('s11', 's4', 's5'), { occasion: 2, direction: 1, weather: 0 })
    expect(s.total).toBeGreaterThan(80)
    expect(scoreOutfit(set('s11', 's4', 's5'), { weights: { color: 1, aesthetic: 0, occasion: 0, fit: 0, preference: 0, weather: 0, accessory: 0 } }).total).toBe(scoreOutfit(set('s11', 's4', 's5')).parts.color)
  })
  it('penalizes the wrong shoes, a second pattern, heat and too many accessories', () => {
    expect(scoreOutfit(set('s9', 's14', 's5'), { occasion: 6 }).total).toBeLessThan(scoreOutfit(set('s9', 's14', 's2'), { occasion: 6 }).total)
    const floral = garment({ category: 'Bottoms', wornAs: 'bottom', pattern: 'Floral', fit: 'Regular' }), plain = garment({ category: 'Bottoms', wornAs: 'bottom', pattern: 'Plain', fit: 'Regular' })
    expect(scoreOutfit([piece('s0'), floral, piece('s2')]).parts.fit).toBeLessThan(scoreOutfit([piece('s0'), plain, piece('s2')]).parts.fit)
    expect(scoreOutfit(set('s3', 's4', 's5'), { weather: 1 }).parts.weather).toBeLessThan(50)
    expect(scoreOutfit(set('s0', 's1', 's2', 's7', 's8', 's23', 's24')).parts.accessory).toBeLessThan(scoreOutfit(set('s0', 's1', 's2', 's7')).parts.accessory)
  })
  it('does not count a hijab or socks as extra accessories', () => {
    const extra = (id: string, name: string): Garment => ({ id, name: { en: name, ms: name }, type: 4, color: '#222222', tag: 2, labels: inferLabels({ name: { en: name, ms: name }, type: 4, tag: 2 }) })
    const essentials = [extra('h', 'Black hijab'), extra('k', 'Long socks'), extra('b', 'Black handbag')], crowd = [extra('n', 'Necklace'), extra('w', 'Watch'), extra('b', 'Black handbag')]
    const said = (more: Garment[]) => scoreOutfit([...set('s11', 's16', 's17'), ...more]).warnings.map(w => w.en)
    expect(said(essentials)).not.toContain('Too many accessories.')
    expect(said(crowd)).toContain('Too many accessories.')
    expect(isValidOutfit(['s11', 's16', 's17', 'h', 'k', 'b'], [...set('s11', 's16', 's17'), ...essentials], { pin: null, extras: 1, shoe: 0, gender: 'female', modest: false })).toBe(true)
    expect(isValidOutfit(['s11', 's16', 's17', 'n', 'b'], [...set('s11', 's16', 's17'), ...crowd], { pin: null, extras: 1, shoe: 0, gender: 'female', modest: false })).toBe(false)
  })
  it('uses the fashion preference as a priority and never scores a piece zero', () => {
    const skirt = set('s11', 's16', 's5'), pants = set('s11', 's4', 's5')
    expect(scoreOutfit(skirt, { fashion: 'male' }).total).toBeLessThan(scoreOutfit(pants, { fashion: 'male' }).total)
    expect(scoreOutfit(skirt, { fashion: 'male' }).total).toBeGreaterThan(0)
    for (const audience of [0, 1, 2, null] as const) for (const f of ['male', 'female', undefined] as const) expect(audienceScore(audience, f)).toBeGreaterThan(0)
    expect(outfitAudience(skirt, 'male')).toBe(2)
    expect([outfitAudience(pants, 'male'), outfitAudience(pants, 'female')]).toEqual([1, 2])
  })
  it('prefers an accessory that fits the occasion', () => expect(accessoryScore(piece('s7'), set('s11', 's4', 's5'), { occasion: 0 })).toBeGreaterThan(accessoryScore(piece('s23'), set('s11', 's4', 's5'), { occasion: 0 })))
})
describe('learning', () => {
  const look = ['s0', 's1', 's2'].map(piece)
  it('raises what is saved and lowers what is disliked', () => {
    expect(tasteScore(learn(EMPTY_PROFILE, 'save', look, 3), look)).toBeGreaterThan(50)
    const no = learn(EMPTY_PROFILE, 'dislike', look)
    expect(tasteScore(no, look)).toBeLessThan(50)
    expect(scoreOutfit(look, { profile: no }).total).toBeLessThan(scoreOutfit(look, { profile: EMPTY_PROFILE }).total - 20)
  })
  it('is neutral with no history', () => expect(tasteScore(EMPTY_PROFILE, look)).toBe(50))
  it('avoids repeating an outfit worn in the last days', () => {
    const p = learn(EMPTY_PROFILE, 'wear', look)
    expect(scoreOutfit(look, { profile: p }).total).toBeLessThan(scoreOutfit(look, { profile: { ...p, worn: [] } }).total)
  })
  it('respects a color the user avoids', () => expect(tasteScore({ ...EMPTY_PROFILE, avoidedColors: ['blue'] }, [piece('s1')])).toBeLessThan(10))
})
