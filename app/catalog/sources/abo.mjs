import { gunzipSync } from 'node:zlib'
import { cached, get, pool, sha } from '../net.mjs'

const BASE = 'https://amazon-berkeley-objects.s3.amazonaws.com/'
const PARTS = [...'0123456789abcdef']
const GROUPS = { SHOES: 'shoes', BOOT: 'boots', SANDAL: 'sandals', HANDBAG: 'bags', TOTE_BAG: 'bags', HAT: 'hats', EYEWEAR: 'eyewear', SUNGLASSES: 'eyewear', WATCH: 'watches', NECKLACE: 'jewellery', EARRING: 'jewellery', BRACELET: 'jewellery', ACCESSORY: 'ties' }
const CHILD = /\b(girls?|boys?|kids?|toddlers?|baby|infants?|child(ren)?|junior)('s)?\b/i
const UNFIT = /mask|gaiter|bandana|pack of|\bset of\b|\d-pack|insole|costume|sock/i

export async function version() {
  const heads = await pool(PARTS, 6, async p => (await get(`${BASE}listings/metadata/listings_${p}.json.gz`, { method: 'HEAD' })).headers.get('etag'))
  if (heads.some(h => !h)) throw new Error('ABO: a listing file has no version')
  return sha(heads.join(), 16)
}
const english = (rows = []) => (rows.find(r => r.language_tag?.startsWith('en')) ?? rows.find(r => !r.language_tag))?.value?.trim() || null

export async function list(version, cache) {
  const images = new Map(gunzipSync(await cached(BASE + 'images/metadata/images.csv.gz', `${cache}/abo-${version}/images.csv.gz`)).toString().trim().split('\n').slice(1).map(line => {
    const [id, height, width, path] = line.split(',')
    return [id, { size: Math.min(height, width), path: path.trim() }]
  }))
  const found = new Map(), perStyle = new Map()
  for (const part of PARTS) {
    const data = await cached(`${BASE}listings/metadata/listings_${part}.json.gz`, `${cache}/abo-${version}/listings_${part}.json.gz`, { timeout: 180_000 })
    for (const line of gunzipSync(data).toString().split('\n')) {
      if (!line) continue
      const row = JSON.parse(line), group = GROUPS[row.product_type?.[0]?.value], title = english(row.item_name), image = images.get(row.main_image_id)
      if (!group || !title || !image || image.size < 500 || found.has(row.item_id) || CHILD.test(title) || UNFIT.test(title)) continue
      if (group === 'ties' && !/\btie\b|necktie|\bbelt\b|scarf/i.test(title)) continue
      found.set(row.item_id, {
        id: 'abo-' + row.item_id, source: 'abo', sourceId: row.item_id, group, url: `${BASE}images/original/${image.path}`, recordUrl: `${BASE}images/original/${image.path}`,
        given: { title: title.slice(0, 200), brand: english(row.brand), color: english(row.color), material: english(row.fabric_type) ?? english(row.material), productType: row.product_type[0].value },
        style: `${english(row.brand)}|${title.replace(/[,(].*$/, '').slice(0, 60)}`,
      })
    }
  }
  // Sizes and colorways repeat, so each style contributes at most two records.
  return [...found.values()].sort((a, b) => (sha(a.id) < sha(b.id) ? -1 : 1)).filter(({ style }) => {
    perStyle.set(style, (perStyle.get(style) ?? 0) + 1)
    return perStyle.get(style) <= 2
  }).map(({ style, ...row }) => row)
}
