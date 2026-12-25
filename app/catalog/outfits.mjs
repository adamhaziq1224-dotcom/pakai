import { OUTFITS_PER_PAIR } from './config.mjs'
import { sha } from './net.mjs'

const rgb = hex => hex.slice(1).match(/../g).map(v => parseInt(v, 16))
function hsl(hex) {
  const [r, g, b] = rgb(hex).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l }
}
const neutral = c => c.s < .22 || c.l < .16 || c.l > .9
/** Neutrals go with everything. Two strong hues need to be close or opposite. */
export function harmony(a, b) {
  const x = hsl(a), y = hsl(b)
  if (neutral(x) || neutral(y)) return 1 + Math.min(.4, Math.abs(x.l - y.l))
  const gap = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h))
  return gap < 32 ? .9 : gap > 150 ? .65 : .1
}
const fits = (a, b) => !a.tag || !b.tag || a.tag === b.tag
const cap = s => s.charAt(0).toUpperCase() + s.slice(1), low = s => s.charAt(0).toLowerCase() + s.slice(1)

function explain(pieces, extra) {
  const [top, bottom, shoes] = pieces, quiet = [top, bottom, shoes].filter(g => neutral(hsl(g.color))).length
  const lead = [top, bottom, shoes].find(g => !neutral(hsl(g.color)))
  const why = quiet === 3 ? { en: `The ${low(top.name.en)}, ${low(bottom.name.en)} and ${low(shoes.name.en)} stay in quiet neutral tones, so the shapes do the work.`, ms: `${cap(top.name.ms)}, ${low(bottom.name.ms)} dan ${low(shoes.name.ms)} kekal dalam tona neutral, jadi potongan menjadi tumpuan.` }
    : quiet > 0 ? { en: `The ${low(lead.name.en)} brings the color, and the neutral pieces around it keep the look balanced.`, ms: `${cap(lead.name.ms)} memberi warna, manakala item neutral lain mengimbangi gaya ini.` }
      : { en: `The ${low(top.name.en)} and ${low(bottom.name.en)} share a related color range, and the ${low(shoes.name.en)} finish it off.`, ms: `${cap(top.name.ms)} dan ${low(bottom.name.ms)} berkongsi rona warna yang serasi, dilengkapkan dengan ${low(shoes.name.ms)}.` }
  const layer = pieces.find(g => g.type === 3)
  const tip = layer ? { en: `Wear the ${low(layer.name.en)} open to show the layer underneath.`, ms: `Pakai ${low(layer.name.ms)} terbuka untuk menyerlahkan lapisan dalam.` }
    : extra ? { en: `Keep other accessories simple so the ${low(extra.name.en)} stands out.`, ms: `Pilih aksesori lain yang ringkas supaya ${low(extra.name.ms)} menyerlah.` }
      : { en: 'Try a small front tuck to define the waist.', ms: 'Selitkan sedikit bahagian depan baju.' }
  return { why, tip }
}

/** Builds distinct PAKAI-generated combinations from imported garments only. Deterministic for the same input. */
export function generateOutfits(garments) {
  const used = new Map(), outfits = new Map(), count = id => used.get(id) ?? 0
  const score = (g, direction, occasion) => (g.directions.includes(direction) ? 1.2 : 0) + (g.occasions.includes(occasion) ? 1 : 0) - count(g.id) * .55 + parseInt(sha(g.id + direction + occasion, 4), 16) / 65535 * .5
  // Pieces made for the occasion are used whenever there are any.
  const suited = (all, occasion) => { const made = all.filter(g => g.occasions.includes(occasion)); return made.length ? made : all }
  const best = (type, picked, direction, occasion, filter = () => true) => suited(garments.filter(g => g.type === type && filter(g) && picked.every(p => fits(p, g))), occasion)
    .map(g => ({ g, s: score(g, direction, occasion) + picked.reduce((n, p) => n + harmony(p.color, g.color), 0) / Math.max(1, picked.length) }))
    .sort((a, b) => b.s - a.s || (a.g.id < b.g.id ? -1 : 1))[0]?.g
  for (let round = 0; round < OUTFITS_PER_PAIR; round++) for (let occasion = 0; occasion < 7; occasion++) for (let direction = 0; direction < 6; direction++) {
    const picked = []
    const add = g => { if (g) picked.push(g); return g }
    if (!add(best(0, picked, direction, occasion)) || !add(best(1, picked, direction, occasion))) continue
    if (!add(best(2, picked, direction, occasion, g => occasion !== 6 || g.footwear !== 'dressy'))) continue
    const layered = direction === 2 || direction === 3 || (round === 1 && occasion === 2)
    if (layered) add(best(3, picked, direction, occasion))
    const extra = add(best(4, picked, direction, occasion))
    const ids = picked.map(g => g.id), id = 'o-' + sha(ids.join(), 12)
    if (outfits.has(id)) continue
    ids.forEach(key => used.set(key, count(key) + 1))
    outfits.set(id, {
      id, ids, origin: 'generated', direction, occasion, style: [3, 0, 1, direction === 2 ? 2 : 0, 3, 3, direction === 2 ? 2 : 0][occasion], tag: picked.find(g => g.tag)?.tag ?? 0,
      name: { en: `${picked[0].name.en} & ${low(picked[1].name.en)}`, ms: `${picked[0].name.ms} & ${low(picked[1].name.ms)}` }, ...explain(picked, extra),
    })
  }
  return [...outfits.values()]
}
