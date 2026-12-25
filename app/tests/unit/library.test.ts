import { existsSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_LIBRARY, loadLibrary, looksFor, readLibrary } from '@/lib/data/library'

const at = (path: string) => new URL('../../public' + path, import.meta.url)
const file = JSON.parse(readFileSync(at('/catalog/catalog.json'), 'utf8'))
const garment = (id: string, type: number, more = {}) => ({ id, type, name: { en: id, ms: id }, color: '#112233', tag: 0, image: `images/${id}.webp`, thumb: `thumbs/${id}.webp`, source: { id: 'x', url: 'https://example.test/a' }, ...more })
const base = [garment('a', 0), garment('b', 1), garment('c', 2), garment('d', 0)]
const look = (id: string, ids: string[], more = {}) => ({ id, ids, name: { en: id, ms: id }, style: 1, direction: 1, occasion: 2, tag: 0, ...more })

describe('published catalogue in the app', () => {
  const library = readLibrary(file)
  it('keeps every garment and outfit', () => {
    expect(library.garments).toHaveLength(file.garments.length)
    expect(library.looks).toHaveLength(file.outfits.length)
    expect(library.trends).toHaveLength((file.trends ?? []).flatMap((t: { looks: unknown[] }) => t.looks).length)
  })
  it('points to photos that exist', () => { for (const g of library.garments) expect(existsSync(at(g.photo!)) && existsSync(at(g.thumb)), g.id).toBe(true) })
  it('never marks a catalogue garment as a sample or an upload', () => expect(library.garments.every(g => g.sample === undefined && !g.deleted)).toBe(true))
  it('credits a licensed source, with the changes made, for every garment', () => {
    expect(library.sources.every(s => s.attribution && s.changes)).toBe(true)
    const sources = new Set(library.sources.map(s => s.id))
    expect(library.garments.every(g => sources.has(g.sourceId))).toBe(true)
  })
})
describe('unexpected catalogue data', () => {
  it('returns an empty library for a broken file', () => { for (const bad of [null, [], 'x', {}]) expect(readLibrary(bad)).toEqual(EMPTY_LIBRARY) })
  it('skips bad garments and duplicates', () => {
    const { garments } = readLibrary({ garments: [...base, garment('a', 0), garment('e', 9), garment('f', 1, { color: 'red' }), garment('g', 1, { image: '../../secret' }), garment('h', 1, { name: {} })] })
    expect(garments.map(g => g.id)).toEqual(['a', 'b', 'c', 'd'])
  })
  it('skips looks with unknown, repeated or missing pieces', () => {
    const { looks } = readLibrary({ garments: base, outfits: [look('ok', ['a', 'b', 'c']), look('gone', ['a', 'b', 'z']), look('twice', ['a', 'a', 'b', 'c']), look('bare', ['a', 'b']), look('tops', ['a', 'd', 'b', 'c'])] })
    expect(looks.map(l => l.library)).toEqual(['ok'])
  })
  it('accepts a full set without bottoms, and only then', () => {
    const { garments, looks } = readLibrary({ garments: [...base, garment('kurung', 0, { full: true })], outfits: [look('set', ['kurung', 'c']), look('doubled', ['kurung', 'b', 'c']), look('bare', ['a', 'c'])] })
    expect(garments.find(g => g.id === 'kurung')!.full).toBe(true)
    expect(looks.map(l => l.library)).toEqual(['set'])
  })
  it('needs a secure source link for a trend', () => {
    const trend = (id: string, url: string) => ({ id, name: { en: id, ms: id }, style: 2, platforms: ['TikTok'], source: { title: 'T', publisher: 'P', url, checked: '2026-12-26' }, looks: [{ id: id + '-1', ids: ['a', 'b', 'c'], tag: 0 }] })
    const { trends } = readLibrary({ garments: base, trends: [trend('good', 'https://example.test'), trend('bad', 'javascript:alert(1)')] })
    expect(trends.map(t => [t.trendId, t.trend.link.checked, t.style, t.trend.platform, t.name.en])).toEqual([['good', '2026-12-26', 2, 'TikTok', 'good']])
  })
  it('shows looks for the chosen model plus unisex looks', () => {
    const { looks } = readLibrary({ garments: base, outfits: [0, 1, 2].map(tag => look('t' + tag, ['a', 'b', 'c'], { tag })) })
    expect(([0, 1, 2] as const).map(p => looksFor(looks, p).length)).toEqual([3, 2, 2])
  })
})
describe('loading', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('reports a missing catalogue', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })))
    await expect(loadLibrary()).rejects.toThrow('404')
  })
})
