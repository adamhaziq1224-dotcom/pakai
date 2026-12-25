// Live check of the three Gemini routes. It needs a running server and uses the real API quota.
import { readFile } from 'node:fs/promises'

const base = process.env.PAKAI_URL ?? 'http://127.0.0.1:3000'
const wardrobe = [['a', 'White linen shirt', 0, '#f3f0ea'], ['b', 'Black trousers', 1, '#202020'], ['c', 'Batik skirt', 1, '#7a3b2e'], ['d', 'Brown loafers', 2, '#5b3524'], ['e', 'Silver watch', 4, '#c0c0c5']]
  .map(([id, name, type, color]) => ({ id, name, type, color, tag: id === 'c' ? 2 : 0, labels: { full: false, audience: id === 'c' ? 2 : 0, subtype: null, material: null, pattern: null, fit: null, aesthetics: [], occasions: [], weather: [], formality: null, modest: true } }))
const context = { wardrobe, destination: 5, direction: 4, weather: 0, shoe: 0, extras: 1, fashion: 'female', modest: true, palette: ['#f6da89', '#252939', '#ede5d7', '#092576'] }
const photo = (await readFile(new URL('../public/images/garments.jpg', import.meta.url))).toString('base64')
let failed = false
for (const [path, body] of [
  ['style', { ...context, pin: 'c', upgrades: [1, 5, 6] }],
  ['shopping', { ...context, options: [0, 1, 3, 5, 6] }],
  ['classify', { mimeType: 'image/jpeg', data: photo }],
]) {
  const start = Date.now()
  const reply = await fetch(`${base}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  console.log(`${path}: ${reply.status} in ${Date.now() - start} ms`, JSON.stringify(await reply.json(), null, 1))
  failed ||= !reply.ok
}
process.exitCode = failed ? 1 : 0
