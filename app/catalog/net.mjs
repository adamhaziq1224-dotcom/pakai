import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

export const sha = (data, length = 64) => createHash('sha256').update(data).digest('hex').slice(0, length)
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))

/** Bounded retries with backoff. Client errors other than 408 and 429 fail at once. */
export async function get(url, { attempts = 4, timeout = 60_000, headers = {}, method = 'GET', body } = {}) {
  let last
  for (let i = 0; i < attempts; i++) {
    try {
      const reply = await fetch(url, { method, body, headers: { 'User-Agent': 'pakai-catalog-importer/1.0', ...headers }, signal: AbortSignal.timeout(timeout) })
      if (reply.ok) return reply
      last = Object.assign(new Error(`HTTP ${reply.status} for ${new URL(url).pathname}`), { status: reply.status })
      if (reply.status < 500 && ![408, 429].includes(reply.status)) throw Object.assign(last, { fatal: true })
      if (i + 1 < attempts) await wait(Math.max(Number(reply.headers.get('retry-after')) * 1000 || 0, 1500 * 2 ** i))
    } catch (error) {
      if (error.fatal) throw error
      last = error
      if (!error.status && i + 1 < attempts) await wait(1500 * 2 ** i)
    }
  }
  throw last
}
/** Downloads once. The file appears only after a complete download. */
export async function cached(url, path, { bytes, ...options } = {}) {
  if (existsSync(path) && (!bytes || (await stat(path)).size === bytes)) return readFile(path)
  const data = Buffer.from(await (await get(url, options)).arrayBuffer())
  if (bytes && data.length !== bytes) throw new Error(`Unexpected size for ${url}`)
  await writeAtomic(path, data)
  return data
}
export async function writeAtomic(path, data) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path + '.part', data)
  await rename(path + '.part', path)
}
export async function pool(items, size, work) {
  const results = new Array(items.length)
  let next = 0
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (next < items.length) { const i = next++; results[i] = await work(items[i], i) } }))
  return results
}
