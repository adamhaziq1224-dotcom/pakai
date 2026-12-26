/** Finds the clothing in a photo. It runs beside the page, so the page stays smooth. */
import * as ort from './ort.mjs'
const SIZE = 320, MEAN = [.485, .456, .406], STD = [.229, .224, .225]
ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = { wasm: new URL('./ort.wasm', import.meta.url).href }
let ready
const load = () => (ready ??= ort.InferenceSession.create(new URL('./u2netp.onnx', import.meta.url).href).catch(error => { ready = undefined; throw error }))

/** Keeps the main shape and others of a fair size, such as the second shoe of a pair. Small spots go. */
function mainShapes(mask) {
  const label = new Int32Array(SIZE * SIZE), sizes = [0], stack = []
  for (let start = 0; start < mask.length; start++) {
    if (mask[start] < .5 || label[start]) continue
    const id = sizes.length; let n = 0
    stack.push(start); label[start] = id
    while (stack.length) {
      const i = stack.pop(), x = i % SIZE; n++
      for (const j of [x > 0 ? i - 1 : -1, x < SIZE - 1 ? i + 1 : -1, i - SIZE, i + SIZE]) if (j >= 0 && j < mask.length && !label[j] && mask[j] >= .5) { label[j] = id; stack.push(j) }
    }
    sizes.push(n)
  }
  const largest = Math.max(...sizes), keep = new Uint8Array(SIZE * SIZE)
  let area = 0
  for (let i = 0; i < mask.length; i++) if (label[i] && sizes[label[i]] >= largest * .2) { keep[i] = 1; area++ }
  // Soft edge pixels stay only beside a kept shape.
  const near = i => { const x = i % SIZE, y = (i - x) / SIZE; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (x + dx >= 0 && x + dx < SIZE && y + dy >= 0 && y + dy < SIZE && keep[(y + dy) * SIZE + x + dx]) return true; return false }
  for (let i = 0; i < mask.length; i++) if (!keep[i] && mask[i] > 0 && !near(i)) mask[i] = 0
  return area / mask.length
}

async function cut(blob) {
  const session = await load(), image = await createImageBitmap(blob), { width, height } = image
  const small = new OffscreenCanvas(SIZE, SIZE), g = small.getContext('2d', { willReadFrequently: true })
  g.drawImage(image, 0, 0, SIZE, SIZE)
  const px = g.getImageData(0, 0, SIZE, SIZE).data, x = new Float32Array(3 * SIZE * SIZE)
  let max = 1
  for (let i = 0; i < px.length; i += 4) max = Math.max(max, px[i], px[i + 1], px[i + 2])
  for (let i = 0; i < SIZE * SIZE; i++) for (let k = 0; k < 3; k++) x[k * SIZE * SIZE + i] = (px[i * 4 + k] / max - MEAN[k]) / STD[k]
  const result = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, SIZE, SIZE]) }), y = result[session.outputNames[0]].data
  let lo = Infinity, hi = -Infinity
  for (const v of y) { if (v < lo) lo = v; if (v > hi) hi = v }
  // Nothing stands out in this photo.
  if (hi < .5 || hi - lo < .3) return null
  const mask = Float32Array.from(y, v => (v - lo) / (hi - lo)), area = mainShapes(mask)
  if (area < .015 || area > .94) return null
  const rough = g.createImageData(SIZE, SIZE)
  for (let i = 0; i < mask.length; i++) rough.data[i * 4 + 3] = mask[i] * 255
  g.putImageData(rough, 0, 0)
  const full = new OffscreenCanvas(width, height), f = full.getContext('2d', { willReadFrequently: true })
  f.imageSmoothingQuality = 'high'
  f.drawImage(small, 0, 0, width, height)
  const alpha = f.getImageData(0, 0, width, height).data
  f.globalCompositeOperation = 'copy'
  f.drawImage(image, 0, 0)
  image.close()
  const out = f.getImageData(0, 0, width, height), d = out.data
  let left = width, top = height, right = 0, bottom = 0
  for (let i = 3; i < d.length; i += 4) {
    const a = Math.min(1, Math.max(0, (alpha[i] / 255 - .45) / .3))
    d[i] = a * 255
    if (a > .5) { const p = (i - 3) / 4, px = p % width, py = (p - px) / width; if (px < left) left = px; if (px > right) right = px; if (py < top) top = py; if (py > bottom) bottom = py }
  }
  if (right - left < 24 || bottom - top < 24) return null
  f.putImageData(out, 0, 0)
  const crop = new OffscreenCanvas(right - left + 1, bottom - top + 1)
  crop.getContext('2d').drawImage(full, -left, -top)
  return crop.convertToBlob({ type: 'image/png' })
}
self.onmessage = async ({ data: { id, blob } }) => { try { self.postMessage({ id, cut: await cut(blob) }) } catch (error) { self.postMessage({ id, cut: null, error: String(error) }) } }
