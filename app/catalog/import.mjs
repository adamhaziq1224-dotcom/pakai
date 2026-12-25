/**
 * Catalog importer. See DATA_SOURCES.md.
 *   npm run catalog:import               first import, or resume an interrupted one
 *   npm run catalog:import -- --small    verified small batch
 *   npm run catalog:sync                 checks both sources and imports only when they changed
 *   npm run catalog:rollback             restores the previously published catalog
 */
import { existsSync } from 'node:fs'
import { appendFile, cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BATCH, EXCLUDED, LABEL_MODEL, MIN_KEEP, MIN_OUTFITS, PIPELINE, QUOTAS, SOURCES } from './config.mjs'
import { cached, pool, sha, writeAtomic } from './net.mjs'
import * as abo from './sources/abo.mjs'
import * as clothing from './sources/clothing.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const PATHS = { cache: process.env.CATALOG_CACHE ?? join(ROOT, '.catalog-cache'), live: process.env.CATALOG_OUT ?? join(ROOT, 'public', 'catalog'), labels: join(ROOT, 'catalog', 'labels.json') }
const ADAPTERS = { clothing, abo }
const TYPES = { top: 0, pants: 1, skirt: 1, shorts: 1, outerwear: 3, shoes: 2, boots: 2, sandals: 2, bags: 4, hats: 4, eyewear: 4, watches: 4, jewellery: 4, ties: 4 }
const KINDS = { top: ['top'], pants: ['pants'], skirt: ['skirt'], shorts: ['shorts'], outerwear: ['outerwear'], shoes: ['shoes'], boots: ['shoes'], sandals: ['shoes'], bags: ['bag'], hats: ['hat'], eyewear: ['eyewear'], watches: ['watch'], jewellery: ['jewellery'], ties: ['tie', 'belt', 'scarf'] }

const readJson = async (path, fallback) => { try { return JSON.parse(await readFile(path, 'utf8')) } catch { return fallback } }
async function log(message) {
  const line = `${new Date().toISOString()} ${message}`
  console.log(line)
  await mkdir(PATHS.cache, { recursive: true })
  await appendFile(join(PATHS.cache, 'import.log'), line + '\n')
}

/** Moves a complete catalog into place and keeps the old one for rollback. */
export async function publish(staging, paths = PATHS) {
  const previous = join(paths.cache, 'previous'), retiring = paths.live + '.old'
  await rm(retiring, { recursive: true, force: true })
  const had = existsSync(paths.live)
  if (had) await rename(paths.live, retiring)
  try {
    await cp(staging, paths.live, { recursive: true })
  } catch (error) {
    await rm(paths.live, { recursive: true, force: true })
    if (had) await rename(retiring, paths.live)
    throw error
  }
  if (had) {
    await rm(previous, { recursive: true, force: true })
    await cp(retiring, previous, { recursive: true })
    await rm(retiring, { recursive: true, force: true })
  }
  await rm(staging, { recursive: true, force: true })
}
/** Throws when a catalog is broken or much smaller than the one it would replace. */
export function verify(next, files, current, { minOutfits = MIN_OUTFITS } = {}) {
  const ids = new Set(next.garments.map(g => g.id))
  if (ids.size !== next.garments.length) throw new Error('duplicate garment ids')
  if (new Set(next.garments.map(g => g.hash)).size !== next.garments.length) throw new Error('duplicate garment images')
  for (const g of next.garments) if (!files.has(g.image) || !files.has(g.thumb)) throw new Error(`missing image for ${g.id}`)
  if (new Set(next.outfits.map(o => o.ids.join())).size !== next.outfits.length) throw new Error('duplicate outfits')
  for (const o of next.outfits) if (o.ids.some(id => !ids.has(id))) throw new Error(`broken outfit ${o.id}`)
  for (const look of (next.trends ?? []).flatMap(t => t.looks)) if (look.ids.some(id => !ids.has(id))) throw new Error(`broken trend look ${look.id}`)
  if (next.outfits.length < minOutfits) throw new Error(`only ${next.outfits.length} outfits`)
  if (current && next.garments.length < current.garments.length * MIN_KEEP) throw new Error(`the catalog would shrink from ${current.garments.length} to ${next.garments.length}`)
}

function judge(label, group) {
  if (!KINDS[group].includes(label.kind)) return `labelled ${label.kind}`
  if (label.quality < 4) return `quality ${label.quality}`
  if (!label.cleanCutout) return 'unclean cutout'
  if (label.person) return 'person visible'
  if (label.child) return 'children’s item'
  if (['large_logo', 'character', 'text'].includes(label.print)) return `print: ${label.print}`
  if (!label.directions.length || !label.occasions.length) return 'no styling labels'
  return null
}
const tidy = (value, length = 40) => { const s = value?.replace(/\s+/g, ' ').trim().slice(0, length); return s && !/^(null|none|unknown|n\/a)$/i.test(s) ? s : null }
const upper = s => s.charAt(0).toUpperCase() + s.slice(1)

function toGarment(row, work, label, importedAt) {
  return {
    id: row.id, type: TYPES[row.group], group: row.group, name: { en: upper(tidy(label.nameEn)), ms: upper(tidy(label.nameMs)) }, subtype: tidy(label.subtype), color: work.color, colorName: tidy(label.colorEn, 24),
    tag: { unisex: 0, men: 1, women: 2 }[label.audience], directions: [...new Set(label.directions)], occasions: [...new Set(label.occasions)], weather: [...new Set(label.weather)],
    footwear: label.footwear === 'none' ? null : label.footwear, material: tidy(row.given.material) ?? tidy(label.material), fit: tidy(label.fit, 24),
    image: `images/${row.id}.${work.hash.slice(0, 8)}.webp`, thumb: `thumbs/${row.id}.${work.hash.slice(0, 8)}.webp`, width: work.width, height: work.height, hash: work.hash,
    source: { id: row.source, recordId: row.sourceId, url: row.recordUrl, given: row.given, importedAt },
    inferred: { by: LABEL_MODEL, fields: ['name', 'subtype', 'colorName', 'tag', 'directions', 'occasions', 'weather', 'footwear', 'fit', ...(row.given.material ? [] : ['material'])] },
  }
}

export async function run({ mode, small = false, force = false }) {
  const { generateOutfits } = await import('./outfits.mjs'), { trendLooks } = await import('./trends.mjs')
  const current = await readJson(join(PATHS.live, 'catalog.json'), null), quotas = small ? Object.fromEntries(Object.keys(QUOTAS).map(k => [k, 3])) : QUOTAS
  const versions = Object.fromEntries(await Promise.all(Object.entries(ADAPTERS).map(async ([id, a]) => [id, await a.version()])))
  await log(`${mode}: sources ${JSON.stringify(versions)}`)
  const unchanged = current && !current.small && current.pipeline === PIPELINE && Object.entries(versions).every(([id, v]) => current.sources.find(s => s.id === id)?.version === v)
  if (mode === 'sync' && unchanged && !force) {
    await writeAtomic(join(PATHS.live, 'catalog.json'), JSON.stringify({ ...current, checkedAt: new Date().toISOString() }))
    await log(`up to date: ${current.garments.length} garments, ${current.outfits.length} outfits`)
    return current
  }
  const { colorOf, hamming, prepare } = await import('./image.mjs'), { labeller } = await import('./label.mjs')
  const label = labeller(process.env.GEMINI_API_KEY?.trim(), message => void log(message)), labels = await readJson(PATHS.labels, {})
  const statePath = join(PATHS.cache, `state-${PIPELINE}.json`), state = await readJson(statePath, {}), files = join(PATHS.cache, 'work'), accepted = [], rejected = {}
  const old = new Map(current?.garments.map(g => [g.id, g])), stats = { examined: {}, downloaded: {} }

  for (const [source, adapter] of Object.entries(ADAPTERS)) {
    const rows = await adapter.list(versions[source], PATHS.cache), groups = Map.groupBy(rows, r => r.group)
    stats.examined[source] = stats.downloaded[source] = 0
    await log(`${source}: ${rows.length} candidate records`)
    for (const [group, all] of groups) {
      // Published records come first, so ids stay stable between runs.
      const queue = [...all.filter(r => old.has(r.id)), ...all.filter(r => !old.has(r.id))]
      let taken = 0, failures = 0
      while (taken < quotas[group] && queue.length) {
        const batch = queue.splice(0, BATCH)
        await pool(batch, 6, async row => {
          stats.examined[source]++
          if (state[row.id]) return
          try {
            await cached(row.url, join(PATHS.cache, 'raw', row.id))
            stats.downloaded[source]++
          } catch (error) {
            failures++
            if (error.status === 404 || error.status === 403) state[row.id] = { error: 'image missing' }
            else await log(`download failed for ${row.id}: ${error.message}`)
          }
        })
        if (failures > 40) throw new Error(`${source}: too many failed downloads`)
        for (const row of batch) {
          if (state[row.id] || !existsSync(join(PATHS.cache, 'raw', row.id))) continue
          try {
            const { image, thumb, ...rest } = await prepare(await readFile(join(PATHS.cache, 'raw', row.id)), PATHS.cache)
            await writeAtomic(join(files, row.id + '.webp'), image)
            await writeAtomic(join(files, row.id + '.thumb.webp'), thumb)
            state[row.id] = rest
          } catch (error) { state[row.id] = { error: error.message } }
        }
        await writeAtomic(statePath, JSON.stringify(state))
        const usable = batch.filter(r => state[r.id] && !state[r.id].error), unlabelled = usable.filter(r => labels[r.id]?.hash !== state[r.id].hash)
        for (let i = 0; i < unlabelled.length; i += 6) {
          if (!label) throw new Error('New items need labels. Set GEMINI_API_KEY and run the import again.')
          const part = unlabelled.slice(i, i + 6)
          const result = await label(await Promise.all(part.map(async r => ({ hint: r.given.title ?? r.given.label, image: await readFile(join(files, r.id + '.webp')) }))))
          part.forEach((r, j) => { const { index, ...value } = result[j]; labels[r.id] = { hash: state[r.id].hash, ...value } })
          await writeAtomic(PATHS.labels, JSON.stringify(labels, null, 1))
        }
        for (const row of batch) {
          const work = state[row.id]
          if (!work) continue
          if (!work.error && work.colorRule !== 2) Object.assign(work, { color: (await colorOf(await readFile(join(files, row.id + '.webp')))) ?? work.color, colorRule: 2 })
          let reason = (EXCLUDED.has(row.id) ? 'removed after visual check' : null) ?? work.error ?? judge(labels[row.id], group)
          if (!reason && accepted.some(a => a.work.hash === work.hash || (a.row.group === group && hamming(a.work.print, work.print) <= 4 && a.work.color === work.color))) reason = 'duplicate image'
          if (!reason && taken >= quotas[group]) continue
          if (reason) { rejected[reason] = (rejected[reason] ?? 0) + 1; continue }
          accepted.push({ row, work, garment: toGarment(row, work, labels[row.id], old.get(row.id)?.source.importedAt ?? new Date().toISOString()) })
          taken++
        }
      }
      await writeAtomic(statePath, JSON.stringify(state))
      await log(`${source}/${group}: ${taken} of ${quotas[group]} accepted`)
    }
  }
  const garments = accepted.map(a => a.garment), outfits = generateOutfits(garments), trends = trendLooks(garments), now = new Date().toISOString()
  const next = {
    schema: 1, pipeline: PIPELINE, small, generatedAt: now, checkedAt: now,
    sources: Object.values(SOURCES).map(s => ({ ...s, version: versions[s.id], garments: garments.filter(g => g.source.id === s.id).length, examined: stats.examined[s.id], sourceOutfits: 0 })),
    counts: { garments: garments.length, images: garments.length, sourceOutfits: 0, generatedOutfits: outfits.length, trends: trends.filter(t => t.looks.length).length, trendLooks: trends.reduce((n, t) => n + t.looks.length, 0) }, garments, outfits, trends,
  }
  const staging = join(PATHS.cache, 'staging'), written = new Set()
  await rm(staging, { recursive: true, force: true })
  await mkdir(join(staging, 'images'), { recursive: true })
  await mkdir(join(staging, 'thumbs'), { recursive: true })
  for (const { row, garment } of accepted) {
    await cp(join(files, row.id + '.webp'), join(staging, garment.image))
    await cp(join(files, row.id + '.thumb.webp'), join(staging, garment.thumb))
    written.add(garment.image).add(garment.thumb)
  }
  await writeFile(join(staging, 'catalog.json'), JSON.stringify(next))
  verify(next, written, current?.small ? null : current, small ? { minOutfits: 10 } : {})
  await publish(staging)
  await log(`rejected: ${JSON.stringify(rejected)}`)
  await log(`published ${garments.length} garments and ${outfits.length} generated outfits (${sha(JSON.stringify(garments.map(g => g.id)), 10)})`)
  return next
}
export async function rollback(paths = PATHS) {
  const previous = join(paths.cache, 'previous')
  if (!existsSync(join(previous, 'catalog.json'))) throw new Error('There is no previous catalog to restore')
  const staging = join(paths.cache, 'staging')
  await rm(staging, { recursive: true, force: true })
  await cp(previous, staging, { recursive: true })
  await publish(staging, paths)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode = 'import'] = process.argv.slice(2), has = flag => process.argv.includes(flag), lock = join(PATHS.cache, 'lock')
  if (!['import', 'sync', 'rollback'].includes(mode)) { console.error('Use import, sync or rollback'); process.exit(2) }
  await mkdir(PATHS.cache, { recursive: true })
  const pid = Number(await readFile(lock, 'utf8').catch(() => 0))
  if (pid) { let alive = true; try { process.kill(pid, 0) } catch { alive = false } if (alive) { console.error(`Another import is running (process ${pid})`); process.exit(3) } }
  await writeFile(lock, String(process.pid))
  try {
    if (mode === 'rollback') { await rollback(); await log('previous catalog restored') } else await run({ mode, small: has('--small'), force: has('--force') })
  } catch (error) {
    await log(`FAILED: ${error.message}. The published catalog was not changed.`)
    process.exitCode = 1
  } finally { await rm(lock, { force: true }) }
}
