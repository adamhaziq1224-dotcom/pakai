/**
 * Runs catalogue photos through the app's own /api/classify code. No running app is needed.
 *   npm run catalog:classify -- --evaluate 30     classify a balanced sample and report accuracy
 *   npm run catalog:classify -- --all             add detailed labels to every catalogue garment
 *   npm run catalog:classify -- --report          rebuild the report from finished results, without any call
 * Reads GEMINI_API_KEY from .env.local through the npm command. Finished results are kept in
 * catalog-results/, so a stopped run continues where it ended and never pays for the same photo twice.
 */
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url)), at = path => new URL('../' + path, import.meta.url)
const flag = name => process.argv.includes(name), value = name => Number(process.argv[process.argv.indexOf(name) + 1]) || 0
const readJson = async (path, fallback) => { try { return JSON.parse(await readFile(at(path), 'utf8')) } catch { return fallback } }
const save = async (path, data) => { await writeFile(at(path + '.tmp'), JSON.stringify(data, null, 1)); await rename(at(path + '.tmp'), at(path)) }
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
/** Slow enough for a free plan. */
const GAP_MS = 4500, RESULTS = 'catalog-results/results.json', LABELS = 'public/catalog-labels.json', REPORT = 'catalog-results/report.json'

const vite = await createServer({ root, configFile: false, logLevel: 'error', server: { middlewareMode: true, watch: null, hmr: false, ws: false }, appType: 'custom', optimizeDeps: { noDiscovery: true }, resolve: { alias: { '@': root + '/src', 'server-only': root + '/tests/empty.ts' } } })
const { readItem, ANALYSIS_VERSION } = await vite.ssrLoadModule('/src/lib/analysis.ts')
// Loaded once, so edits made during a long run cannot interrupt it.
const { POST: classify } = await vite.ssrLoadModule('/src/app/api/classify/route.ts')
const { overall, toCheck } = await vite.ssrLoadModule('/src/lib/labels.ts')
await mkdir(at('catalog-results'), { recursive: true })
const catalog = await readJson('public/catalog/catalog.json', null)
if (!catalog) { console.error('There is no catalogue to classify yet.'); process.exit(2) }
const results = await readJson(RESULTS, {}), fresh = g => results[g.id]?.hash === g.hash && results[g.id].version === ANALYSIS_VERSION

/** Takes garments from each source group in turn, so small groups are not drowned out. */
function balanced(count) {
  const groups = [...Map.groupBy(catalog.garments, g => g.group).values()], picked = []
  for (let i = 0; picked.length < count && groups.some(g => g[i]); i++) for (const g of groups) if (g[i] && picked.length < count) picked.push(g[i])
  return picked
}
const work = flag('--report') ? [] : (flag('--all') ? catalog.garments : balanced(value('--evaluate') || 30)).filter(g => !fresh(g))
console.log(`${catalog.garments.length} garments, ${Object.keys(results).length} finished, ${work.length} to classify`)
let stopped = null
for (const [n, g] of work.entries()) {
  const image = await sharp(fileURLToPath(at('public/catalog/' + g.image))).flatten({ background: '#ffffff' }).jpeg({ quality: 88 }).toBuffer(), start = Date.now()
  for (let attempt = 0; ; attempt++) {
    const reply = await classify(new Request('http://localhost/api/classify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mimeType: 'image/jpeg', data: image.toString('base64') }) })).catch(() => null)
    const body = await reply?.json().catch(() => null)
    if (reply?.ok) {
      results[g.id] = { hash: g.hash, version: ANALYSIS_VERSION, ms: Date.now() - start, items: body.items, photoIssue: body.photoIssue }
      await save(RESULTS, results)
      console.log(`${n + 1}/${work.length} ${g.name.en}: ${body.items.map(i => `${i.category} · ${i.subcategory.en} · ${i.genderCategory}`).join(' | ') || 'nothing found'}`)
      break
    }
    const code = body?.code ?? 'upstream'
    if (['missing_key', 'bad_key', 'no_quota'].includes(code) || attempt >= 5) { stopped = code; break }
    console.log(`  ${code}, waiting`)
    await sleep(8000 * 2 ** attempt)
  }
  if (stopped) { console.error(`Stopped: ${stopped}. Run the same command again to continue.`); break }
  await sleep(Math.max(0, GAP_MS - (Date.now() - start)))
}

/** What the source itself says. Only these facts count as the answer key. */
const SLOT = { top: 0, pants: 1, skirt: 1, shorts: 1, outerwear: 3, shoes: 2, boots: 2, sandals: 2, bags: 4, hats: 4, eyewear: 4, watches: 4, jewellery: 4, ties: 4 }
function sourceGender(g) {
  const title = g.source.given?.title ?? '', women = /\bwomen'?s?\b|\bladies\b/i.test(title), men = /\bmen'?s?\b/i.test(title)
  return women && men ? 0 : /\bunisex\b/i.test(title) ? 0 : women ? 2 : men ? 1 : null
}
/** Maps the source's own wording to our material list. The first fiber named is the main one. */
const FIBERS = [[/faux|pu leather|vegan|polyurethane|polyester|polypropylene|nylon|acrylic|acetate|synthetic|rubber|resin|plastic|elast/, 'Synthetic'], [/leather/, 'Leather'], [/suede/, 'Suede'], [/cotton/, 'Cotton'], [/linen/, 'Linen'], [/denim/, 'Denim'], [/wool|cashmere/, 'Wool'], [/knit/, 'Knit'], [/silk/, 'Silk'], [/satin/, 'Satin'], [/velvet/, 'Velvet'], [/canvas/, 'Canvas'], [/metal|steel|silver|gold/, 'Metal'], [/straw/, 'Straw']]
function sourceMaterial(g) {
  const text = (g.source.given?.material ?? '').toLowerCase()
  return FIBERS.map(([words, name]) => ({ name, at: text.search(words) })).filter(f => f.at >= 0).sort((a, b) => a.at - b.at)[0]?.name ?? null
}
const KEYS = ['Unisex', 'Male', 'Female'], done = catalog.garments.filter(fresh).map(g => ({ g, item: results[g.id].items[0] ? readItem(results[g.id].items[0]) : null }))
const pct = (a, b) => (b ? `${a}/${b} (${Math.round(a / b * 100)}%)` : 'none')
const category = done.filter(d => d.item?.type === SLOT[d.g.group]), misses = done.filter(d => d.item?.type !== SLOT[d.g.group])
const known = done.filter(d => d.item && sourceGender(d.g) !== null), decided = known.filter(d => d.item.labels.audience !== null)
const exact = decided.filter(d => d.item.labels.audience === sourceGender(d.g)), opposite = decided.filter(d => { const a = d.item.labels.audience, b = sourceGender(d.g); return a && b && a !== b })
const given = done.filter(d => d.item && sourceMaterial(d.g)), stated = given.filter(d => d.item.labels.material)
const material = stated.filter(d => d.item.labels.material === sourceMaterial(d.g)), flagged = stated.filter(d => d.item.labels.material !== sourceMaterial(d.g) && toCheck(d.item.labels).includes('material'))
const matrix = {}
for (const d of known) { const row = KEYS[sourceGender(d.g)], col = d.item.labels.audience === null ? 'Not sure' : KEYS[d.item.labels.audience]; (matrix[row] ??= {})[col] = (matrix[row][col] ?? 0) + 1 }
const times = done.map(d => results[d.g.id].ms).sort((a, b) => a - b)
const report = {
  at: new Date().toISOString(), photos: done.length, foundNothing: done.filter(d => !d.item).length, severalItems: done.filter(d => results[d.g.id].items.length > 1).length,
  category: pct(category.length, done.length), categoryByGroup: Object.fromEntries([...Map.groupBy(done, d => d.g.group)].map(([k, v]) => [k, `${v.filter(d => d.item?.type === SLOT[k]).length}/${v.length}`])), categoryMisses: misses.map(d => `${d.g.id} ${d.g.name.en}: source ${d.g.group}, got ${d.item?.labels.subtype?.en ?? 'nothing'}`),
  genderSourceStated: known.length, genderExact: pct(exact.length, known.length), genderOpposite: pct(opposite.length, known.length), genderNotSure: pct(known.length - decided.length, known.length), genderSourceByAnswer: matrix,
  materialSourceStated: given.length, materialAnswered: pct(stated.length, given.length), materialCorrectWhenAnswered: pct(material.length, stated.length), materialMistakesFlagged: pct(flagged.length, stated.length - material.length),
  averageConfidence: Math.round(done.reduce((n, d) => n + (d.item ? overall(d.item.labels) : 0), 0) / Math.max(1, done.length) * 100) / 100, medianMs: times[times.length >> 1] ?? null,
}
await save(REPORT, report)
console.log(JSON.stringify(report, null, 1))

/** Source facts win over the model: category slot, stated gender range and stated material. */
const labels = Object.fromEntries(done.filter(d => d.item && d.item.type === SLOT[d.g.group]).map(({ g, item }) => {
  const l = { ...item.labels, by: 'catalog' }, gender = sourceGender(g), m = sourceMaterial(g)
  if (gender !== null) { l.audience = gender; l.confidence = { ...l.confidence, audience: 1 } }
  if (m) { l.material = m; l.confidence = { ...l.confidence, material: 1 } }
  return [g.id, l]
}))
await writeFile(at(LABELS), JSON.stringify(labels))
console.log(`${Object.keys(labels).length} detailed labels written to ${LABELS}`)
if (done.length < catalog.garments.length) console.log(`INCOMPLETE: ${done.length} of ${catalog.garments.length} garments have detailed labels`)
await vite.close()
process.exitCode = stopped ? 1 : 0
