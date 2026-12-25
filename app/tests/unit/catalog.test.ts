/** The published Outfit Library, built from the PAKAI Studio 320 dataset. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path: string) => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'))
interface Item { id: string; type: number; tag: number; gender: string; full: boolean; hash: string; image: string; modestCompatible: boolean; name: { en: string; ms: string }; source: { recordId: string; given: { collection: string } } }
interface Look { id: string; ids: string[]; origin: string; tag: number }
const catalog = read('public/catalog/catalog.json') as { garments: Item[]; outfits: Look[]; trends: { origin: string; source: { url: string; checked: string }; looks: Look[] }[] }, items = new Map(catalog.garments.map(g => [g.id, g]))
const dataset = read('../dataset/catalog.json') as { id: string; name: string; collection: string; image: string }[], outfits = read('../dataset/outfits.json') as unknown[]

describe('published catalog', () => {
  it('takes every gender from the collection and its folder', () => {
    expect(catalog.garments).toHaveLength(dataset.length)
    for (const g of catalog.garments) {
      const from = dataset.find(d => d.id === g.source.recordId && d.name.toLowerCase() === g.name.en.toLowerCase())!
      expect([g.id, g.gender, g.tag]).toEqual([g.id, ...(from.collection === 'Men' ? ['male', 1] : ['female', 2])])
      expect(from.image.startsWith(from.collection + '/')).toBe(true)
    }
  })
  it('has a valid photo and both names for every garment', () => {
    for (const g of catalog.garments) {
      expect(readFileSync(new URL('../../public/catalog/' + g.image, import.meta.url)).toString('latin1', 8, 12)).toBe('WEBP')
      expect(g.name.en && g.name.ms).toBeTruthy()
    }
  })
  it('has no duplicate garments or outfits', () => {
    expect(items.size).toBe(catalog.garments.length)
    expect(new Set(catalog.outfits.map(o => [...o.ids].sort().join())).size).toBe(catalog.outfits.length)
  })
  it('keeps every dataset outfit and only complete outfits', () => {
    expect(catalog.outfits.filter(o => o.origin === 'dataset')).toHaveLength(outfits.length)
    for (const o of catalog.outfits) { const pieces = o.ids.map(id => items.get(id)!), full = pieces.some(p => p.full); expect([0, 1, 2].map(k => pieces.filter(p => p.type === k).length)).toEqual([1, full ? 0 : 1, 1]) }
  })
  it('gives women full coverage tops and bottoms', () => { for (const g of catalog.garments) if (g.tag === 2 && g.type < 2) expect([g.name.en, g.modestCompatible]).toEqual([g.name.en, true]) })
  it('links every trend to a source and marks looks as recreations', () => {
    for (const t of catalog.trends) {
      expect(t.origin).toBe('recreation')
      expect(t.source.url).toMatch(/^https:/)
      expect(t.source.checked).toMatch(/^\d{4}-\d\d-\d\d$/)
      expect(t.looks.every(l => l.ids.every(id => items.has(id)))).toBe(true)
    }
  })
})
