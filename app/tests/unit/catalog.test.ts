import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error plain JavaScript module
import { publish, rollback, verify } from '../../catalog/import.mjs'
// @ts-expect-error plain JavaScript module
import { generateOutfits } from '../../catalog/outfits.mjs'
// @ts-expect-error plain JavaScript module
import { get } from '../../catalog/net.mjs'

const catalog = JSON.parse(readFileSync(new URL('../../public/catalog/catalog.json', import.meta.url), 'utf8'))
const ids = new Set(catalog.garments.map((g: { id: string }) => g.id))
const at = (file: string) => new URL('../../public/catalog/' + file, import.meta.url)

describe('published catalog', () => {
  it('has a valid image, source and license for every garment', () => {
    const sources = new Map(catalog.sources.map((s: { id: string }) => [s.id, s]))
    for (const g of catalog.garments) {
      expect(readFileSync(at(g.image)).toString('latin1', 8, 12)).toBe('WEBP')
      expect(existsSync(at(g.thumb))).toBe(true)
      expect(sources.get(g.source.id)).toMatchObject({ licenseUrl: expect.stringMatching(/^https:/), attribution: expect.any(String) })
      expect(g.name.en && g.name.ms && g.source.importedAt && g.inferred.by).toBeTruthy()
    }
  })
  it('has no duplicate garments, photos or outfits', () => {
    expect(ids.size).toBe(catalog.garments.length)
    expect(new Set(catalog.garments.map((g: { hash: string }) => g.hash)).size).toBe(catalog.garments.length)
    expect(new Set(catalog.outfits.map((o: { ids: string[] }) => o.ids.join())).size).toBe(catalog.outfits.length)
  })
  it('has at least 100 complete outfits, all labeled as generated', () => {
    expect(catalog.outfits.length).toBeGreaterThanOrEqual(100)
    const type = new Map(catalog.garments.map((g: { id: string; type: number }) => [g.id, g.type]))
    for (const o of catalog.outfits) { expect(o.origin).toBe('generated'); expect(o.ids.slice(0, 3).map((id: string) => type.get(id))).toEqual([0, 1, 2]) }
  })
  it('links every trend to a source and marks looks as recreations', () => {
    for (const t of catalog.trends) {
      expect(t.origin).toBe('recreation')
      expect(t.source.url).toMatch(/^https:/)
      expect(t.source.checked).toMatch(/^\d{4}-\d\d-\d\d$/)
      for (const look of t.looks) expect(look.ids.every((id: string) => ids.has(id))).toBe(true)
    }
  })
  it('generates the same outfits for the same garments', () => expect(generateOutfits(catalog.garments)).toEqual(catalog.outfits))
})

describe('safe publishing', () => {
  let root = '', paths = { cache: '', live: '' }
  const stage = async (text: string) => { const s = join(paths.cache, 'staging'); await mkdir(s, { recursive: true }); await writeFile(join(s, 'catalog.json'), text); return s }
  const live = () => readFile(join(paths.live, 'catalog.json'), 'utf8')
  beforeEach(async () => { root = await mkdtemp(join(tmpdir(), 'pakai-')); paths = { cache: join(root, 'cache'), live: join(root, 'live') }; await mkdir(paths.cache) })
  afterEach(() => rm(root, { recursive: true, force: true }))
  it('replaces the catalog and restores the previous one', async () => {
    await publish(await stage('one'), paths)
    await publish(await stage('two'), paths)
    expect(await live()).toBe('two')
    await rollback(paths)
    expect(await live()).toBe('one')
  })
  it('keeps the live catalog when publishing fails', async () => {
    await publish(await stage('one'), paths)
    await expect(publish(join(paths.cache, 'absent'), paths)).rejects.toThrow()
    expect(await live()).toBe('one')
  })
  it('rejects missing images, broken outfits and a shrunken catalog', () => {
    const g = (id: string) => ({ id, hash: id, image: id, thumb: id }), files = new Set(['a', 'b', 'c'])
    const options = { minOutfits: 0 }
    expect(() => verify({ garments: [g('a'), g('x')], outfits: [] }, files, null, options)).toThrow('missing image')
    expect(() => verify({ garments: [g('a')], outfits: [{ id: 'o', ids: ['z'] }] }, files, null, options)).toThrow('broken outfit')
    expect(() => verify({ garments: [g('a')], outfits: [] }, files, { garments: [g('a'), g('b'), g('c')] }, options)).toThrow('shrink')
    expect(() => verify({ garments: [g('a'), g('a')], outfits: [] }, files, null, options)).toThrow('duplicate')
  })
})
describe('downloads', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('stops at once on a missing file', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('', { status: 404 }))
    vi.stubGlobal('fetch', fetch)
    await expect(get('https://example.test/x')).rejects.toThrow('404')
    expect(fetch).toHaveBeenCalledTimes(1)
  })
  it('gives up after a bounded number of retries', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn().mockResolvedValue(new Response('', { status: 503 }))
    vi.stubGlobal('fetch', fetch)
    const result = expect(get('https://example.test/x', { attempts: 3 })).rejects.toThrow('503')
    await vi.runAllTimersAsync()
    await result
    expect(fetch).toHaveBeenCalledTimes(3)
    vi.useRealTimers()
  })
})
