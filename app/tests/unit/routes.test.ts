/** Gemini is mocked here. See `npm run check:gemini` for live calls. */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const generate = vi.hoisted(() => vi.fn())
vi.mock('@google/genai', () => {
  class ApiError extends Error { constructor(readonly status: number, message = '') { super(message) } }
  class GoogleGenAI { models = { generateContent: generate } }
  return { ApiError, GoogleGenAI, ThinkingLevel: { LOW: 'LOW' } }
})
import { ApiError } from '@google/genai'
import { POST as classify } from '@/app/api/classify/route'
import { POST as shopping } from '@/app/api/shopping/route'
import { GET as status } from '@/app/api/status/route'
import { POST as style } from '@/app/api/style/route'
import { POST as tryon } from '@/app/api/tryon/route'
import { resetRateLimit } from '@/lib/server/gemini'
import { analysis } from './fixtures'

const text = (en: string) => ({ en, ms: en })
const failure = (code: number, message = '') => new (ApiError as unknown as new (s: number, m: string) => Error)(code, message)
const plain = { full: false, audience: 0, subtype: null, material: null, pattern: null, fit: null, aesthetics: [], occasions: [], weather: [], formality: null }
const wardrobe = [['a', 'White shirt', 0], ['b', 'Jeans', 1], ['c', 'Sneakers', 2], ['d', 'Watch', 4], ['e', 'Brown belt', 4]].map(([id, name, type]) => ({ id, name, type, color: '#112233', tag: 0, labels: plain }))
const context = { wardrobe, destination: 2, direction: 1, weather: 0, shoe: 0, extras: 1, fashion: 'male', palette: ['#111111', '#222222', '#333333', '#444444'] }
const styleBody = { ...context, pin: null, upgrades: [3, 6] }
const post = (body: unknown, headers: Record<string, string> = {}) => new Request('http://localhost/api', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })
const reply = (value: unknown) => generate.mockResolvedValue({ text: typeof value === 'string' ? value : JSON.stringify(value) })
const idea = (...ids: string[]) => ({ ids, why: text('Why'), tip: text('Tip') })

const jpegHead = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(20).fill(0)]).toString('base64')
beforeEach(() => { vi.stubEnv('GEMINI_API_KEY', 'test-value'); vi.stubEnv('GEMINI_MODEL', ''); vi.stubEnv('GEMINI_BACKUP_MODEL', ''); generate.mockReset(); resetRateLimit(); vi.spyOn(console, 'error').mockImplementation(() => {}); vi.spyOn(console, 'warn').mockImplementation(() => {}) })

describe('model view', () => {
  const pieces = [{ name: 'Shoes', type: 2 }, { name: 'Shirt', type: 0 }].map(p => ({ ...p, gender: 'unisex', mimeType: 'image/jpeg', data: jpegHead }))
  it('sends the fixed model first, then each garment', async () => {
    generate.mockResolvedValue({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: 'a'.repeat(20) } }] } }] })
    expect(await (await tryon(post({ model: 'female', pieces }))).json()).toEqual({ mimeType: 'image/png', data: 'a'.repeat(20) })
    const { parts } = generate.mock.calls[0][0].contents[0]
    expect(parts.filter((p: object) => 'inlineData' in p)).toHaveLength(3)
    expect(parts[3].text).toContain('Shirt')
  })
  it('separates a plan without image quota from a short limit', async () => {
    generate.mockRejectedValue(failure(429, 'Quota exceeded, limit: 0, model: x'))
    expect((await (await tryon(post({ model: 'male', pieces }))).json()).code).toBe('no_quota')
    generate.mockRejectedValue(failure(429, 'Quota exceeded, limit: 20'))
    expect((await (await tryon(post({ model: 'male', pieces }))).json()).code).toBe('rate_limited')
  })
})
describe('guards', () => {
  it('reports a missing key without calling Gemini', async () => {
    vi.stubEnv('GEMINI_API_KEY', '')
    const r = await style(post(styleBody))
    expect([r.status, await r.json()]).toEqual([503, { code: 'missing_key' }])
    expect(await status().json()).toEqual({ configured: false, model: null, imageModel: null })
    expect(generate).not.toHaveBeenCalled()
  })
  it('never returns the key', async () => expect(JSON.stringify(await status().json())).not.toContain('test-value'))
  it('rejects cross-site, malformed and oversized requests', async () => {
    expect((await style(post(styleBody, { 'sec-fetch-site': 'cross-site' }))).status).toBe(403)
    expect((await style(post('{oops'))).status).toBe(400)
    expect((await style(post({ ...styleBody, destination: 99 }))).status).toBe(400)
    expect((await style(post('x'.repeat(260_001)))).status).toBe(413)
  })
  it('limits requests per minute', async () => {
    reply({ ideas: [idea('a', 'b', 'c')], upgrade: null })
    const codes = []
    for (let i = 0; i < 21; i++) codes.push((await style(post(styleBody))).status)
    expect(codes.filter(c => c === 200)).toHaveLength(20)
    expect(codes.at(-1)).toBe(429)
  })
  it.each([429, 503])('uses the backup model once when the main one answers %i', async code => {
    generate.mockRejectedValueOnce(failure(code)).mockResolvedValue({ text: JSON.stringify({ ideas: [idea('a', 'b', 'c')], upgrade: null }) })
    expect((await style(post(styleBody))).status).toBe(200)
    expect(generate.mock.calls.map(c => c[0].model)).toEqual(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'])
  })
  it('stops after the backup, and never uses it for a rejected key', async () => {
    generate.mockRejectedValue(failure(429))
    expect((await (await style(post(styleBody))).json()).code).toBe('rate_limited')
    expect(generate).toHaveBeenCalledTimes(2)
    generate.mockClear()
    generate.mockRejectedValue(failure(403))
    expect((await (await style(post(styleBody))).json()).code).toBe('bad_key')
    expect(generate).toHaveBeenCalledTimes(1)
  })
  it.each([[429, 'rate_limited'], [403, 'bad_key'], [500, 'upstream']])('maps Gemini status %i to %s', async (code, name) => {
    generate.mockRejectedValue(failure(code))
    expect((await (await style(post(styleBody))).json()).code).toBe(name)
  })
  it('retries once when Gemini is overloaded', async () => {
    generate.mockRejectedValueOnce(failure(503)).mockResolvedValue({ text: JSON.stringify({ ideas: [idea('a', 'b', 'c')], upgrade: null }) })
    expect((await style(post(styleBody))).status).toBe(200)
    expect(generate).toHaveBeenCalledTimes(2)
  })
  it('rejects a reply that is not the agreed JSON', async () => { reply('Sure! Here you go'); expect((await (await style(post(styleBody))).json()).code).toBe('invalid_reply') })
})
describe('styling', () => {
  it('keeps valid outfits, orders pieces and drops invented ones', async () => {
    reply({ ideas: [idea('c', 'a', 'b'), idea('a', 'b', 'ghost')], upgrade: { id: 3, reason: text('Sharp') } })
    expect(await (await style(post(styleBody))).json()).toMatchObject({ ideas: [{ ids: ['a', 'b', 'c'] }], upgrade: { id: 3 } })
  })
  it('fails when no outfit is valid and ignores an upgrade that was not offered', async () => {
    reply({ ideas: [idea('a', 'b')], upgrade: null })
    expect((await style(post(styleBody))).status).toBe(502)
    reply({ ideas: [idea('a', 'b', 'c')], upgrade: { id: 8, reason: text('Cap') } })
    expect((await (await style(post(styleBody))).json()).upgrade).toBeNull()
  })
})
describe('the collection rule on the server', () => {
  const women = { ...wardrobe[0], id: 'w', name: 'Butter blouse', tag: 2, labels: { ...plain, audience: 2 } }, unknown = { ...wardrobe[0], id: 'x', name: 'Mystery shirt', labels: { ...plain, audience: null } }
  it('hides other and unknown pieces from Gemini and rejects them in its answer', async () => {
    reply({ ideas: [idea('w', 'b', 'c'), idea('x', 'b', 'c'), idea('a', 'b', 'c')], upgrade: null })
    const { ideas } = await (await style(post({ ...styleBody, wardrobe: [...wardrobe, women, unknown] }))).json()
    expect(ideas.map((i: { ids: string[] }) => i.ids)).toEqual([['a', 'b', 'c']])
    expect(generate.mock.calls[0][0].contents[0].parts[0].text).not.toMatch(/Butter blouse|Mystery/)
  })
  it('needs a chosen collection', async () => expect((await style(post({ ...styleBody, fashion: undefined }))).status).toBe(400))
  it('drops shopping ideas from the other collection, even when Gemini labels them wrongly', async () => {
    const item = (name: string, gender: string, type = 4) => ({ catalog: null, name: text(name), gender, type, search: name, store: '', reason: text('Good') })
    const names = async (fashion: string, items: object[]) => { reply({ items }); return (await (await shopping(post({ ...context, fashion, options: [5] }))).json()).items.map((i: { name: { en: string } }) => i.name.en) }
    expect(await names('male', [item('Chiffon hijab', 'unisex'), item('Pearl set', 'female'), item('Leather sling bag', 'male')])).toEqual(['Leather sling bag'])
    expect(await names('female', [item('Songkok', 'unisex'), item('Mini skirt', 'female', 1), item('Bawal hijab', 'female')])).toEqual(['Bawal hijab'])
  })
  it('refuses to dress a model in the other collection', async () => {
    const pieces = ['male', 'female'].map((gender, type) => ({ name: 'Piece', type, gender, mimeType: 'image/jpeg', data: jpegHead }))
    expect((await tryon(post({ model: 'male', pieces }))).status).toBe(400)
    expect(generate).not.toHaveBeenCalled()
  })
})
describe('what the stylist receives', () => {
  it('includes labels and preference but no photo', async () => {
    reply({ ideas: [idea('a', 'b', 'c')], upgrade: null })
    const labels = { full: false, audience: 1, subtype: 'Oxford shirt', material: 'Cotton', pattern: 'Plain', fit: 'Slim', aesthetics: [1], occasions: [2], weather: [0], formality: 6 }
    await style(post({ ...styleBody, fashion: 'male', taste: { likes: ['Minimalist'], avoids: [] }, wardrobe: wardrobe.map(g => ({ ...g, labels })) }))
    const sent = JSON.parse(generate.mock.calls[0][0].contents[0].parts[0].text)
    expect(sent).toMatchObject({ fashionPreference: 'Male', likes: ['Minimalist'] })
    expect(sent.wardrobe[0]).toMatchObject({ madeFor: 'Male', styles: ['Smart Casual'], occasions: ['Office'], formality: 6 })
    expect(JSON.stringify(sent)).not.toMatch(/photo|blob:|base64/i)
  })
})
describe('shopping', () => {
  it('drops owned and unknown items and strips links', async () => {
    const item = (name: string, catalog: number | null = null) => ({ catalog, name: text(name), gender: 'unisex', type: 4, search: name, store: 'Shop https://bad.example/x', reason: text('Good') })
    reply({ items: [item('Watch'), item('Leather belt'), item('Anything', 8), item('Blazer', 3), item('Pearl brooch'), item('Canvas backpack')] })
    const { items } = await (await shopping(post({ ...context, options: [3] }))).json()
    expect(items.map((i: { name: { en: string } }) => i.name.en)).toEqual(['Charcoal blazer', 'Canvas backpack'])
    expect(items[1].store).toBe('Shop')
  })
})
describe('classification', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Array(20).fill(0)]).toString('base64')
  it('returns one entry per garment and drops a repeated box', async () => {
    reply({ photoIssue: 'none', items: [analysis(), analysis({ box: [1, 0, 499, 500] }), analysis({ category: 'Bottoms', wornAs: 'bottom', box: [500, 0, 1000, 500] })] })
    const { items } = await (await classify(post({ mimeType: 'image/jpeg', data: jpeg }))).json()
    expect(items.map((i: { category: string }) => i.category)).toEqual(['Tops', 'Bottoms'])
  })
  it('repairs small slips and keeps the valid garments', async () => {
    const good = analysis()
    reply({ photoIssue: 'none', items: [{ ...good, hexColor: 'A9C7E8', formality: 12, matchingColors: ['blue', '#112233'], confidence: { ...good.confidence, fit: 1.2 } }, { ...good, category: 'Spaceship' }] })
    const { items } = await (await classify(post({ mimeType: 'image/jpeg', data: jpeg }))).json()
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ hexColor: '#A9C7E8', formality: 10, matchingColors: ['#112233'], confidence: { fit: 1 } })
  })
  it('sends a simple schema that Gemini accepts', async () => {
    reply({ photoIssue: 'none', items: [] })
    await classify(post({ mimeType: 'image/jpeg', data: jpeg }))
    expect(JSON.stringify(generate.mock.calls[0][0].config.responseJsonSchema)).not.toMatch(/maxItems|"minimum"|"pattern":"/)
  })
  it('accepts a photo without clothing', async () => {
    reply({ photoIssue: 'dark', items: [] })
    expect(await (await classify(post({ mimeType: 'image/jpeg', data: jpeg }))).json()).toEqual({ photoIssue: 'dark', items: [] })
  })
  it('rejects a reply with an unknown category', async () => {
    reply({ photoIssue: 'none', items: [analysis({ genderCategory: 'Boys' as 'Male' })] })
    expect((await classify(post({ mimeType: 'image/jpeg', data: jpeg }))).status).toBe(502)
  })
  it('rejects a disguised file and unsupported types', async () => {
    expect((await classify(post({ mimeType: 'image/png', data: jpeg }))).status).toBe(415)
    expect((await classify(post({ mimeType: 'image/svg+xml', data: jpeg }))).status).toBe(400)
    expect(generate).not.toHaveBeenCalled()
  })
})
