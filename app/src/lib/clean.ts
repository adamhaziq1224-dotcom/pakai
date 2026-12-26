/** Cleans clothing photos on the device: the background goes, the real photo of the clothing stays. Nothing is sent anywhere. */
const WORKER = '/clean/worker.mjs', PATIENCE = 90_000, IDLE = 60_000, SIDE = 900
export interface PhotoView { original: boolean; turns: number }

let worker: Worker | null = null, last = 0, idle: ReturnType<typeof setTimeout> | undefined
const jobs = new Map<number, (cut: Blob | null) => void>(), known = new WeakMap<Blob, Promise<Blob | null>>()
function stop() { worker?.terminate(); worker = null; for (const answer of [...jobs.values()]) answer(null); jobs.clear() }
function start() {
  if (worker) return worker
  worker = new Worker(WORKER, { type: 'module' })
  worker.onmessage = ({ data }: MessageEvent<{ id: number; cut: Blob | null }>) => jobs.get(data.id)?.(data.cut)
  worker.onerror = stop
  return worker
}
/** The clothing alone on a clear background, or null when it cannot be told apart. The same photo is worked out once. */
export function cutOut(photo: Blob): Promise<Blob | null> {
  const before = known.get(photo)
  if (before) return before
  const job = new Promise<Blob | null>(resolve => {
    clearTimeout(idle)
    const id = ++last, timer = setTimeout(stop, PATIENCE)
    // The model leaves memory after a quiet minute.
    jobs.set(id, cut => { jobs.delete(id); clearTimeout(timer); clearTimeout(idle); idle = setTimeout(stop, IDLE); resolve(cut) })
    try { start().postMessage({ id, blob: photo }) } catch { jobs.get(id)?.(null) }
  })
  known.set(photo, job)
  // A failure may be a weak connection on the website, so the next try starts again.
  void job.then(cut => { if (!cut) known.delete(photo) })
  return job
}

/** Turns the photo by quarter turns. A cut-out is centred on the ivory background of the library photos, with a soft shadow. */
export async function compose(photo: Blob, turns: number, cut: boolean): Promise<Blob> {
  const image = await createImageBitmap(photo), side = turns % 2 === 1, w = side ? image.height : image.width, h = side ? image.width : image.height
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!, scale = cut ? Math.min(SIDE * .82 / w, SIDE * .86 / h) : 1
  canvas.width = cut ? SIDE : w
  canvas.height = cut ? SIDE : h
  if (cut) { g.fillStyle = '#f6f1ea'; g.fillRect(0, 0, SIDE, SIDE); g.shadowColor = 'rgb(90 74 64 / .28)'; g.shadowBlur = 22; g.shadowOffsetY = 9 }
  g.imageSmoothingQuality = 'high'
  g.translate(canvas.width / 2, canvas.height / 2)
  g.rotate(turns * Math.PI / 2)
  g.drawImage(image, -image.width * scale / 2, -image.height * scale / 2, image.width * scale, image.height * scale)
  image.close()
  return new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Encoding failed'))), 'image/jpeg', .86))
}
