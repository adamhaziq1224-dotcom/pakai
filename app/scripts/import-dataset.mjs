/**
 * Builds the Outfit Library from the PAKAI Studio 320 dataset in ../dataset. Run: npm run dataset:import
 * It works offline. Names and styling facts come from catalog/dataset-labels.mjs.
 * Gender comes from the dataset's collection field and must agree with its Men or Women folder.
 */
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { sha } from '../catalog/net.mjs'
import { describe } from '../catalog/dataset-labels.mjs'
import { generateOutfits } from '../catalog/outfits.mjs'
import { trendLooks } from '../catalog/trends.mjs'

const APP = fileURLToPath(new URL('..', import.meta.url)), SOURCE = join(APP, '..', 'dataset'), LIVE = join(APP, 'public', 'catalog')
const json = async path => JSON.parse(await readFile(path, 'utf8'))
/** The same groups the app uses for its six style directions. */
const DIRECTIONS = [[1, 4, 6, 0], [3, 6, 4], [2, 8, 9, 7], [5, 11, 4, 13], [10, 14, 3], [12, 0, 9]]
const TYPE = { Tops: 0, 'Baju Kurung': 0, Pants: 1, Shoes: 2, Outerwear: 3, Accessories: 4 }

/** Main garment color, measured against the plain ivory background. */
async function mainColor(path, pale) {
  const { data, info: { width: w, height: h } } = await sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true }), at = (x, y) => [0, 1, 2].map(c => data[(y * w + x) * 3 + c])
  const back = [at(3, 3), at(w - 4, 3), at(3, h - 4), at(w - 4, h - 4)].reduce((s, p) => s.map((v, c) => v + p[c] / 4), [0, 0, 0]), bins = new Map()
  let solid = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y)
    if (Math.hypot(...p.map((v, c) => v - back[c])) < 34) continue
    solid++
    const key = p.map(v => v >> 5).join(), bin = bins.get(key) ?? [0, 0, 0, 0]
    p.forEach((v, c) => { bin[c] += v }); bin[3]++; bins.set(key, bin)
  }
  // White and ivory clothes barely differ from the background, so the middle of the photo decides.
  if (pale) return pale.toLowerCase()
  if (solid < w * h * .14) { const s = [0, 0, 0]; let n = 0; for (let y = h * .4 | 0; y < h * .6; y++) for (let x = w * .4 | 0; x < w * .6; x++) { at(x, y).forEach((v, c) => { s[c] += v }); n++ } return '#' + s.map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('') }
  const top = [...bins.values()].sort((a, b) => b[3] - a[3]), near = top.filter(b => [0, 1, 2].every(c => Math.abs(b[c] / b[3] - top[0][c] / top[0][3]) < 40)), n = near.reduce((s, b) => s + b[3], 0)
  return '#' + [0, 1, 2].map(c => Math.round(near.reduce((s, b) => s + b[c], 0) / n).toString(16).padStart(2, '0')).join('')
}

const counters = new Map(), GENDER = { Men: 'male', Women: 'female' }
const items = (await json(join(SOURCE, 'catalog.json'))).map(g => {
  const group = `${g.collection} ${g.category}`, n = counters.get(group) ?? 0, [folder] = g.image.split('/')
  counters.set(group, n + 1)
  // Two independent sources must agree before an item gets a gender.
  if (!GENDER[g.collection] || folder !== g.collection) throw new Error(`${g.id} ${g.name}: collection and folder disagree`)
  // The dataset numbers kurung and women's jackets the same way, so kurung get their own prefix.
  return { ...g, key: g.category === 'Baju Kurung' ? g.id.replace('WO', 'WK') : g.id, gender: GENDER[g.collection], label: describe(g, n) }
})
if (new Set(items.map(i => i.key)).size !== items.length) throw new Error('The dataset has repeated IDs')
const staging = LIVE + '.new', garments = [], full = {}, sentence = v => v.charAt(0).toUpperCase() + v.slice(1)
await rm(staging, { recursive: true, force: true })
await mkdir(join(staging, 'images'), { recursive: true })
for (const i of items) {
  const l = i.label, bytes = await readFile(join(SOURCE, i.image)), kurung = i.category === 'Baju Kurung', type = TYPE[i.category], tag = i.gender === 'male' ? 1 : 2, id = 'ps-' + i.key
  const image = `images/${id}.${sha(bytes, 8)}.webp`, color = await mainColor(join(SOURCE, i.image), l.pale), { aesthetics, occasions, weather, material } = l
  await writeFile(join(staging, image), await sharp(bytes).webp({ quality: 92 }).toBuffer())
  const traditional = kurung || /baju melayu|baju kurung|kebaya/i.test(i.name), name = { en: sentence(i.name), ms: l.nameMs }
  garments.push({
    id, type, name, subtype: l.subtype, color, colorName: l.color, tag, directions: DIRECTIONS.flatMap((d, n) => (aesthetics.some(a => d.includes(a)) ? [n] : [])), occasions, weather, footwear: type === 2 ? (/sneaker|trainer|runner|running|low tops|high tops|slip ons|skate/i.test(i.name) ? 'sneakers' : /sandal|slide/i.test(i.name) ? 'casual' : 'dressy') : null,
    material, fit: l.fit, image, hash: sha(bytes, 16), category: i.category, full: kurung, gender: i.gender, modestCompatible: l.modest, classificationConfidence: 1, source: { id: 'studio320', recordId: i.id, url: '', given: { name: i.name, collection: i.collection, category: i.category } },
  })
  full[id] = {
    group: traditional ? 6 : type, full: kurung, audience: tag, subtype: { en: l.subtype, ms: l.subtypeMs }, colorName: { en: l.color, ms: l.colorMs }, secondary: [], material, pattern: l.pattern, fit: type === 2 || type === 4 ? null : l.fit, aesthetics, occasions, weather,
    formality: l.formality, sleeve: l.sleeve, modest: l.modest, goodColors: [], pairs: [], confidence: { audience: 1 }, reason: null, by: 'catalog', edited: [],
  }
}
const byId = new Map(garments.map(g => [g.id, g])), low = v => v.charAt(0).toLowerCase() + v.slice(1), looks = [], seen = new Set()
const add = (ids, more) => { const key = [...ids].sort().join(); if (seen.has(key)) return; seen.add(key); const pieces = ids.map(id => byId.get(id)); looks.push({ id: 'o-' + sha(key, 12), ids, tag: pieces[0].tag, ...more }) }

/** The dataset's own outfits, unchanged. Codes: occasion, style direction, broad style. */
const PLAN = { 'Rumah terbuka': [5, 4, 3, 'Open house', 'Rumah terbuka'], Kenduri: [5, 4, 3, 'Family feast', 'Kenduri'], Campus: [1, 0, 0, 'Campus', 'Kampus'], Office: [2, 3, 1, 'Office', 'Pejabat'], 'Batik & festivities': [5, 4, 3, 'Batik and festivities', 'Batik dan perayaan'], Weekend: [3, 5, 0, 'Weekend', 'Hujung minggu'] }
for (const o of await json(join(SOURCE, 'outfits.json'))) {
  const [occasion, direction, style, en, ms] = PLAN[o.occasion]
  // In this list WO always means a kurung. The dataset reuses the same numbers for jackets.
  const ids = o.ids.map(id => 'ps-' + id.replace('WO', 'WK')), pieces = ids.map(id => byId.get(id))
  if (pieces.some(p => !p)) throw new Error(`Outfit "${o.name}" has an unknown piece`)
  ids.sort((a, b) => byId.get(a).type - byId.get(b).type)
  const [top, ...rest] = ids.map(id => byId.get(id)), bottom = rest.find(p => p.type === 1), shoes = rest.find(p => p.type === 2), extra = rest.filter(p => p.type === 4 && !/socks/i.test(p.name.en))
  add(ids, { origin: 'dataset', occasion, direction, style, name: { en: `${top.name.en}`, ms: `${top.name.ms}` }, 
    why: { en: `${top.name.en}${bottom ? ` with ${low(bottom.name.en)}` : ' is a complete set'}, finished with ${low(shoes.name.en)}. Chosen for: ${en.toLowerCase()}.`, ms: `${top.name.ms}${bottom ? ` dengan ${low(bottom.name.ms)}` : ' ialah set lengkap'}, dilengkapkan dengan ${low(shoes.name.ms)}. Sesuai untuk: ${ms.toLowerCase()}.` },
    tip: extra.length ? { en: `Let the ${low(extra.at(-1).name.en)} be the only extra detail.`, ms: `Jadikan ${low(extra.at(-1).name.ms)} satu-satunya perincian tambahan.` } : { en: 'Keep accessories simple.', ms: 'Pilih aksesori yang ringkas.' } })
}
const fromDataset = looks.length
/** More combinations, built separately for men and women so that no outfit mixes them. */
for (const tag of [1, 2]) {
  // Ties and socks need a person's judgement. Women's looks get a hijab, like every women's outfit in the dataset.
  const pool = garments.filter(g => g.tag === tag && !g.full && (g.type !== 4 || (tag === 2 ? /hijab/i.test(g.name.en) : !/tie|briefcase/i.test(g.name.en))))
  for (const { id, ids, tag: _, ...o } of generateOutfits(pool).slice(0, 63)) {
    if (tag === 1) { add(ids, o); continue }
    const shoes = byId.get(ids[2]), dark = parseInt(shoes.color.slice(1, 3), 16) < 90, named = v => garments.find(g => g.name.en === v).id, boots = /boots/i.test(shoes.name.en)
    add([...ids, ...(boots ? [] : [named(dark ? 'Black long socks' : 'Cream long socks')]), ...(o.occasion === 6 ? [] : [named(/red|burgundy|black|silver/i.test(shoes.name.en) ? 'Wine handbag' : 'Brown shoulder bag')])], o)
  }
}
const trends = [1, 2].flatMap(tag => trendLooks(garments.filter(g => g.tag === tag && !g.full && !/socks/i.test(g.name.en))).map(t => ({ ...t, looks: t.looks.map(l => ({ ...l, tag })) })))
const merged = [...Map.groupBy(trends, t => t.id).values()].map(all => ({ ...all[0], looks: all.flatMap(t => t.looks.slice(0, 3)) })).filter(t => t.looks.length)
const now = new Date().toISOString()
await writeFile(join(staging, 'catalog.json'), JSON.stringify({
  schema: 1, dataset: 'PAKAI Studio 320', generatedAt: now, sources: [],
  counts: { garments: garments.length, men: garments.filter(g => g.tag === 1).length, women: garments.filter(g => g.tag === 2).length, datasetOutfits: fromDataset, generatedOutfits: looks.length - fromDataset, trends: merged.length, trendLooks: merged.reduce((n, t) => n + t.looks.length, 0) }, garments, outfits: looks, trends: merged,
}))
// The live folder is replaced only after everything above worked.
await rm(LIVE + '.old', { recursive: true, force: true })
if (existsSync(LIVE)) await rename(LIVE, LIVE + '.old')
await cp(staging, LIVE, { recursive: true })
await writeFile(join(APP, 'public', 'catalog-labels.json'), JSON.stringify(full))
await rm(staging, { recursive: true, force: true }); await rm(LIVE + '.old', { recursive: true, force: true })
console.log((await json(join(LIVE, 'catalog.json'))).counts)
