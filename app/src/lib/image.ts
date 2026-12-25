import { hex } from './color'
import type { Garment } from './types'

export interface Prepared { blob: Blob; url: string; color: string; filename: string }
export const MAX_FILE_BYTES = 25_000_000

/** Resizes a photo, strips its metadata and reads the average color at its center. */
export async function prepareImage(source: Blob, filename: string): Promise<Prepared> {
  if (!source.type.startsWith('image/') || source.type === 'image/svg+xml' || source.size > MAX_FILE_BYTES) throw new Error('Unsupported image')
  const image = await createImageBitmap(source), scale = Math.min(1, 900 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const part = (n: number, f: number) => Math.max(1, Math.floor(n * f))
  const px = ctx.getImageData(Math.floor(canvas.width * .4), Math.floor(canvas.height * .4), part(canvas.width, .2), part(canvas.height, .2)).data
  const sum = [0, 0, 0]
  for (let i = 0; i < px.length; i += 4) for (let j = 0; j < 3; j++) sum[j] += px[i + j]
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Encoding failed'))), 'image/jpeg', .82))
  return { blob, url: URL.createObjectURL(blob), color: hex(sum.map(v => v * 4 / px.length)), filename }
}
const encode = (canvas: HTMLCanvasElement, quality = .84) => new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Encoding failed'))), 'image/jpeg', quality))
/** Cuts one detected garment out of a photo. The box is ymin, xmin, ymax, xmax from 0 to 1000. */
export async function cropPhoto(photo: Prepared, [y0, x0, y1, x1]: number[], color: string): Promise<Prepared> {
  const image = await createImageBitmap(photo.blob), pad = 25, at = (v: number, size: number) => Math.round(Math.max(0, Math.min(1000, v)) / 1000 * size)
  const left = at(x0 - pad, image.width), top = at(y0 - pad, image.height), width = at(x1 + pad, image.width) - left, height = at(y1 + pad, image.height) - top
  if (width < 24 || height < 24) { image.close(); return photo }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.drawImage(image, left, top, width, height, 0, 0, width, height)
  image.close()
  const blob = await encode(canvas)
  return { blob, url: URL.createObjectURL(blob), color, filename: photo.filename }
}
/** A small picture of one garment for the model view. */
export async function garmentPicture(g: Garment): Promise<Blob> {
  const more = (g.sample ?? 0) >= 9, n = more ? 4 : 3, k = more ? g.sample! - 9 : g.sample ?? 0
  const source = await createImageBitmap(await (await fetch(g.sample === undefined ? g.photo! : more ? '/images/colors.jpg' : '/images/garments.jpg')).blob()), cell = g.sample === undefined ? null : { w: source.width / n, h: source.height / n }
  const [x, y, w, h] = cell ? [k % n * cell.w + 2, Math.floor(k / n) * cell.h + 2, cell.w - 4, cell.h - 4] : [0, 0, source.width, source.height]
  const scale = Math.min(1, 640 / Math.max(w, h)), canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, x, y, w, h, 0, 0, canvas.width, canvas.height)
  source.close()
  return encode(canvas)
}
export const fromBase64 = (data: string, type: string) => new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type })
/** Cuts one garment out of the sample sheet for the labeled demo. */
export async function samplePhoto(): Promise<Prepared> {
  const sheet = await createImageBitmap(await (await fetch('/images/garments.jpg')).blob(), 522, 2, 256, 256)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  canvas.getContext('2d')!.drawImage(sheet, 0, 0)
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Encoding failed'))), 'image/jpeg', .9))
  return { blob, url: URL.createObjectURL(blob), color: '#eae2d2', filename: 'Retro_sneakers.jpg' }
}
export async function toBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let out = ''
  for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768))
  return btoa(out)
}
/** Demo-only guess from the filename. It never looks at the photo. */
export function guessFromFilename(filename: string) {
  const label = filename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  const type = [/shirt|tee|blouse|top|sweater|baju|kemeja/i, /pant|skirt|jean|short|trouser|seluar/i, /shoe|boot|sneaker|loafer|heel|flat|kasut/i, /jacket|coat|blazer|jaket/i, /bag|belt|watch|cap|scarf|glasses|beg|aksesori/i].findIndex(r => r.test(label))
  return { type: Math.max(0, type), name: type < 0 ? '' : label.slice(0, 45) }
}
