/** Runs the real app inside one HTML page. Storage is in memory and AI replies are samples. */
import 'fake-indexeddb/auto'
import { createRoot } from 'react-dom/client'
import { Shell } from '@/components/Shell'
import { CATALOG } from '@/lib/data/catalog'
import { fromWire } from '@/lib/wire'
import { DIRECTION_TIPS } from '@/lib/i18n'
import { DEFAULT_PREFS, buildLook, type Ctx } from '@/lib/matching'
import type { AnalysisItem } from '@/lib/contracts'
import type { Garment } from '@/lib/types'

declare const IMAGES: Record<string, string>, CATALOGUE: unknown, LABELS: unknown
const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector<E>(q)!
const START = { lang: 'en', size: 1, ai: 'ok' }
let state = structuredClone(START)

const both = (en: string, ms: string) => ({ en, ms })
/** The sample answer for any uploaded photo. */
const SNEAKERS: AnalysisItem = {
  name: both('Retro sneakers', 'Sneakers retro'), category: 'Footwear', wornAs: 'footwear', subcategory: both('Sneakers', 'Sneakers'), designEvidence: 'Sample', genderCategory: 'Unisex', primaryColor: both('Cream', 'Krim'), hexColor: '#eae2d2', secondaryColors: [],
  material: 'Suede', pattern: 'Color block', fit: 'Regular', sleeveLength: 'Not applicable', garmentLength: 'Not applicable', modestCompatible: true, aesthetics: ['Casual', 'Vintage'], occasions: ['Campus', 'Casual Day'], weather: ['Mild', 'Hot'], formality: 3, matchingColors: [], worksWith: ['Tops', 'Bottoms'],
  confidence: { genderCategory: .9, category: .95, color: .9, material: .8, pattern: .8, fit: .8, aesthetics: .85, occasions: .85, weather: .85, formality: .8, modest: .9 }, reasoning: both('Sample answer.', 'Jawapan contoh.'), box: [0, 0, 1000, 1000],
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const wait = (ms: number, signal?: AbortSignal | null) => new Promise<void>((ok, no) => { const id = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(id); no(new DOMException('Aborted', 'AbortError')) }) })
const realFetch = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const path = String(input instanceof Request ? input.url : input)
  if (path === '/api/status') return json({ configured: true, model: 'sample' })
  const image = /^\/images\/(\w+)\.jpg$/.exec(path)
  if (image) return new Response(Uint8Array.from(atob(IMAGES[image[1]]), c => c.charCodeAt(0)), { headers: { 'Content-Type': 'image/jpeg' } })
  if (path === '/catalog/catalog.json') return json(CATALOGUE)
  if (path === '/catalog-labels.json') return json(LABELS)
  if (!path.startsWith('/api/')) return realFetch(input, init)
  await wait(900, init?.signal)
  if (state.ai === 'error') return json({ code: 'upstream' }, 503)
  const body = JSON.parse(String(init?.body))
  if (path === '/api/classify') return json({ items: [SNEAKERS], photoIssue: 'none' })
  if (path === '/api/shopping') return json({ items: body.options.slice(0, 4).map((id: number) => ({ catalog: id, name: CATALOG[id].name, gender: CATALOG[id].gender, type: CATALOG[id].type, search: CATALOG[id].name.en, store: CATALOG[id].store, reason: CATALOG[id].reason })) })
  const inventory: Garment[] = body.wardrobe.map(fromWire)
  const { destination, direction, weather, shoe, extras } = body
  const ctx: Ctx = { prefs: { ...DEFAULT_PREFS, destination, direction, weather, shoe, extras, swatches: body.palette, custom: true, rule: 0 }, inventory, pin: body.pin, fashion: body.fashion, modest: body.modest }
  const looks = [0, 1, 2].map(n => buildLook(ctx, n)).filter((ids, i, all) => all.findIndex(o => o.join() === ids.join()) === i)
  const up = body.upgrades[0]
  return json({
    ideas: looks.map(ids => ({ ids, why: { en: 'Sample answer: these pieces share calm colors and suit where you are going.', ms: 'Jawapan contoh: warna item ini sepadan dan sesuai dengan tempat yang anda tuju.' }, tip: DIRECTION_TIPS[direction] })).slice(0, 3),
    upgrade: up === undefined ? null : { id: up, reason: CATALOG[up].reason },
  })
}

let root = createRoot($('#app'))
root.render(<Shell preview={false} />)

const TEXT = {
  en: { title: 'PAKAI clothes design', intro: 'Every outfit shows the real clothes. Models appear only in the main Home slides. This is your real app, running inside the page. Tap the PAKAI logo for the side panel. My wardrobe starts empty and every preset outfit is in the Outfit Library. The AI answers are samples, and nothing is kept after you close it.', lang: 'Language', size: 'Phone size', sizes: ['Small', 'Normal', 'Large'], ai: 'AI answer', ais: ['Works', 'Shows an error'], again: 'Start again' },
  ms: { title: 'Reka bentuk pakaian PAKAI', intro: 'Setiap gaya menunjukkan pakaian sebenar. Model hanya ada pada slaid utama. Ini aplikasi sebenar anda, berjalan dalam halaman ini. Tekan logo PAKAI untuk panel sisi. Almari bermula kosong dan semua gaya sedia ada berada dalam Koleksi Gaya. Jawapan AI ialah contoh, dan tiada apa disimpan selepas ditutup.', lang: 'Bahasa', size: 'Saiz telefon', sizes: ['Kecil', 'Biasa', 'Besar'], ai: 'Jawapan AI', ais: ['Berjaya', 'Tunjuk ralat'], again: 'Mula semula' },
}
const SIZES = [[360, 780], [390, 844], [430, 932]]
const side = $('#side')
function fit() {
  const [w, h] = SIZES[state.size], beside = innerWidth >= 540, frame = $('#frame')
  frame.style.setProperty('--w', w + 'px'); frame.style.setProperty('--ph', h - 38 + 'px')
  frame.style.zoom = String(beside ? Math.min(1, (innerWidth - 288) / (w + 18), (innerHeight - 24) / (h + 18)) : Math.min(1, (innerWidth - 24) / (w + 18)))
}
const appLang = () => ($('#pakai header .langButton')?.textContent === 'BM' ? 'ms' : 'en')
function draw() {
  const c = TEXT[state.lang as 'en' | 'ms']
  const seg = (label: string, key: string, options: [unknown, string][]) => `<h2 id="l-${key}">${label}</h2><div class="seg" role="group" aria-labelledby="l-${key}">${options.map(([v, l]) => `<button type="button" data-key="${key}" data-value="${v}" aria-pressed="${String((state as Record<string, unknown>)[key]) === String(v)}">${l}</button>`).join('')}</div>`
  side.innerHTML = `<h1>${c.title}</h1><p>${c.intro}</p>`
    + seg(c.lang, 'lang', [['en', 'English'], ['ms', 'Bahasa Melayu']]) + seg(c.size, 'size', c.sizes.map((l, i) => [i, l]))
    + seg(c.ai, 'ai', [['ok', c.ais[0]], ['error', c.ais[1]]])
    + `<button type="button" class="again">${c.again}</button>`
  fit()
}
async function again() {
  root.unmount()
  await new Promise<void>(ok => { const r = indexedDB.open('pakai'); r.onsuccess = () => { const names = [...r.result.objectStoreNames]; if (!names.length) return ok(); const tx = r.result.transaction(names, 'readwrite'); names.forEach(n => tx.objectStore(n).clear()); tx.oncomplete = () => { r.result.close(); ok() } }; r.onerror = () => ok() })
  state = structuredClone(START); draw()
  root = createRoot($('#app')); root.render(<Shell preview={false} />)
}
side.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button')
  if (!b) return
  const { key, value } = b.dataset
  if (b.classList.contains('again')) return void again()
  if (key === 'lang') { if (appLang() !== value) $('#pakai header .langButton').click(); state.lang = value! }
  else if (key) Object.assign(state, { [key]: key === 'size' ? +value! : value })
  draw()
  side.querySelector<HTMLElement>(`[data-key="${key}"][data-value="${value}"]`)?.focus({ preventScroll: true })
})
addEventListener('resize', fit)

/** Lets a computer mouse drag the swipe rows, as a finger does on a phone. */
let drag: { rail: HTMLElement; x: number; left: number; moved: boolean } | null = null
const phone = $('#app')
phone.addEventListener('pointerdown', e => {
  const rail = (e.target as HTMLElement).closest<HTMLElement>('.rail')
  if (rail && e.pointerType === 'mouse' && e.button === 0) drag = { rail, x: e.clientX, left: rail.scrollLeft, moved: false }
})
addEventListener('pointermove', e => {
  if (!drag) return
  const dx = (e.clientX - drag.x) / Number($('#frame').style.zoom || 1)
  if (Math.abs(dx) > 6) drag.moved = true
  if (drag.moved) { drag.rail.style.scrollSnapType = 'none'; drag.rail.scrollLeft = drag.left - dx }
})
addEventListener('pointerup', () => {
  if (!drag) return
  const { rail, left, moved } = drag
  drag = null
  if (!moved) return
  const stop = (e: Event) => { e.stopPropagation(); e.preventDefault() }
  addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true))
  const cards = [...rail.children] as HTMLElement[], step = cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : rail.clientWidth
  const from = Math.round(left / step), delta = rail.scrollLeft - left, by = Math.abs(delta) > 45 ? Math.sign(delta) * Math.max(1, Math.round(Math.abs(delta) / step)) : 0
  if (!rail.classList.contains('pills')) rail.scrollTo({ left: (from + by) * step, behavior: 'smooth' })
  setTimeout(() => { rail.style.scrollSnapType = '' }, 450)
})

/** Keeps the sidebar in step when the language is changed inside the phone. */
new MutationObserver(() => {
  const lang = appLang()
  if ($('#pakai header .langButton') && lang !== state.lang) { state.lang = lang; draw() }
}).observe($('#app'), { childList: true, subtree: true, characterData: true })

const clock = () => { $('#clock').textContent = new Date().toTimeString().slice(0, 5) }
clock(); setInterval(clock, 10_000)
draw()
