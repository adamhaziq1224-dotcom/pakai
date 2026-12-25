import * as ort from 'onnxruntime-node'
import sharp from 'sharp'
import { SEGMENTER } from './config.mjs'
import { cached, sha } from './net.mjs'

let session
async function segment(rgb, info, cache) {
  session ??= (async () => {
    await cached(SEGMENTER.url, `${cache}/isnet.onnx`, { bytes: SEGMENTER.bytes, timeout: 600_000 })
    return ort.InferenceSession.create(`${cache}/isnet.onnx`)
  })()
  const model = await session, n = SEGMENTER.size, count = n * n
  const raw = await sharp(rgb, { raw: info }).resize(n, n, { fit: 'fill' }).raw().toBuffer(), input = new Float32Array(3 * count)
  for (let p = 0; p < count; p++) for (let c = 0; c < 3; c++) input[c * count + p] = raw[p * 3 + c] / 255 - .5
  const out = (await model.run({ [model.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, n, n]) }))[model.outputNames[0]].data
  let low = Infinity, high = -Infinity
  for (let p = 0; p < count; p++) { low = Math.min(low, out[p]); high = Math.max(high, out[p]) }
  const mask = Buffer.alloc(count)
  // The curve removes faint background haze around the garment.
  for (let p = 0; p < count; p++) mask[p] = Math.max(0, Math.min(255, 255 * ((out[p] - low) / (high - low) - .12) / .76))
  return sharp(mask, { raw: { width: n, height: n, channels: 1 } }).resize(info.width, info.height, { fit: 'fill' }).toColourspace('b-w').raw().toBuffer()
}

/** Main color of the garment pixels, measured from the image. */
export function mainColor(rgba) {
  const bins = new Map(), solid = [], pale = p => Math.min(rgba[p], rgba[p + 1], rgba[p + 2]) > 195 && Math.max(rgba[p], rgba[p + 1], rgba[p + 2]) - Math.min(rgba[p], rgba[p + 1], rgba[p + 2]) < 22
  for (let p = 0; p < rgba.length; p += 4) if (rgba[p + 3] >= 230) solid.push(p)
  // Pale pixels are often a studio reflection. They count only when little else is left.
  const strong = solid.filter(p => !pale(p)), used = strong.length > solid.length * .38 ? strong : solid
  for (const p of used) {
    const key = (rgba[p] >> 5) << 6 | (rgba[p + 1] >> 5) << 3 | rgba[p + 2] >> 5, bin = bins.get(key) ?? [0, 0, 0, 0]
    for (let c = 0; c < 3; c++) bin[c] += rgba[p + c]
    bin[3]++
    bins.set(key, bin)
  }
  const top = [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, 3)
  if (!top.length) return null
  // Neighbouring bins belong to one shade, so close ones are merged.
  const [first] = top, near = top.filter(b => [0, 1, 2].every(c => Math.abs(b[c] / b[3] - first[c] / first[3]) < 45)), total = near.reduce((n, b) => n + b[3], 0)
  return '#' + [0, 1, 2].map(c => Math.round(near.reduce((n, b) => n + b[c], 0) / total).toString(16).padStart(2, '0')).join('')
}

/** Validates, cuts out and resizes one photo. Throws with a reason when it is unusable. */
export async function prepare(bytes, cache) {
  const meta = await sharp(bytes).metadata().catch(() => null)
  if (!meta || !['jpeg', 'png', 'webp'].includes(meta.format)) throw new Error('corrupt image')
  if (Math.min(meta.width, meta.height) < 300) throw new Error('image too small')
  const { data, info } = await sharp(bytes).rotate().flatten({ background: '#fff' }).toColourspace('srgb').resize(1000, 1000, { fit: 'inside', withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const shape = { width: info.width, height: info.height, channels: 3 }, mask = await segment(data, shape, cache)
  let covered = 0, edge = 0, soft = 0
  const { width: w, height: h } = info
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = mask[y * w + x]
    if (a > 128) { covered++; if (x < 2 || y < 2 || x > w - 3 || y > h - 3) edge++ }
    if (a > 40 && a < 215) soft++
  }
  const area = covered / (w * h)
  if (area < .06 || area > .9) throw new Error('garment not found')
  if (edge / (2 * (w + h) * 2) > .12) throw new Error('garment is cropped')
  if (soft / covered > .16) throw new Error('unclear outline')
  const cut = await sharp(data, { raw: shape }).joinChannel(mask, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer()
  const trimmed = await sharp(cut).trim({ background: '#00000000', threshold: 12 }).png().toBuffer()
  const image = await sharp(trimmed).resize(640, 640, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 88 }).toBuffer({ resolveWithObject: true })
  const thumb = await sharp(trimmed).resize(200, 200, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer()
  const pixels = await sharp(trimmed).resize(120, 120, { fit: 'inside' }).ensureAlpha().raw().toBuffer(), color = mainColor(pixels)
  if (!color) throw new Error('no solid color')
  const grey = await sharp(trimmed).flatten({ background: '#fff' }).resize(9, 8, { fit: 'fill' }).greyscale().raw().toBuffer()
  let print = ''
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) print += grey[y * 9 + x] > grey[y * 9 + x + 1] ? 1 : 0
  return { image: image.data, thumb, width: image.info.width, height: image.info.height, color, hash: sha(bytes), print }
}
export async function colorOf(webp) {
  return mainColor(await sharp(webp).resize(120, 120, { fit: 'inside' }).ensureAlpha().raw().toBuffer())
}
export const hamming = (a, b) => [...a].reduce((n, bit, i) => n + (bit !== b[i]), 0)
export const labelView = webp => sharp(webp).flatten({ background: '#fff' }).resize(384, 384, { fit: 'inside' }).jpeg({ quality: 80 }).toBuffer()
