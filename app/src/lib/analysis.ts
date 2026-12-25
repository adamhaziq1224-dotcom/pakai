/** Turns a structured Gemini result into stored labels. Shared by the server, the browser and the catalogue script. */
import { analysisItem, type AnalysisItem } from './contracts'
import { checkAudience } from './eligible'
import { AESTHETIC_KEYS, AUDIENCE_KEYS, GROUP_KEYS, OCCASION_KEYS, UNKNOWN, WEATHER_KEYS, WORN_AS, slotOf, type Fit, type Group, type Labels, type Material, type Pattern } from './labels'
import type { Category, Tag, Text } from './types'

/** Raise this when the prompt or the fields change, so cached results are requested again. */
export const ANALYSIS_VERSION = 2
/** The fashion category needs more certainty than other fields before it is stated. */
const AUDIENCE_UNKNOWN = .6

const capital = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)
const tidy = (t: Text, length: number): Text | null => {
  const clean = (v: string) => capital(v.replace(/https?:\/\/\S+/gi, '').replace(/\s+/g, ' ').trim().slice(0, length))
  const en = clean(t.en), ms = clean(t.ms)
  return !en || /^(unknown|none|n\/a|null)$/i.test(en) ? null : { en, ms: ms || en }
}
const codes = (values: readonly string[], keys: readonly string[]) => [...new Set(values.map(v => keys.indexOf(v)))].filter(i => i >= 0)

export interface Detected { name: Text; type: Category; color: string; tag: Tag; labels: Labels; box: number[]; confidence: number }

export function readItem(item: AnalysisItem): Detected {
  const c = item.confidence, group = GROUP_KEYS.indexOf(item.category) as Group, worn = WORN_AS.indexOf(item.wornAs)
  // The category decides the slot. Only traditional wear uses the reported position.
  const full = (group === 5 || group === 6) && (item.wornAs === 'full_body' || (group === 5 && item.wornAs !== 'top'))
  const type = slotOf(group, worn === 5 ? 0 : (worn as Category)), clothing = type !== 2 && type !== 4
  const known = <V extends string>(value: V | 'Unknown', sure: number) => (value === 'Unknown' || sure < UNKNOWN ? null : (value as Exclude<V, 'Unknown'>))
  const audience = checkAudience(item.genderCategory === 'Uncertain' || c.genderCategory < AUDIENCE_UNKNOWN ? null : (AUDIENCE_KEYS.indexOf(item.genderCategory) as Tag), `${item.name.en} ${item.subcategory.en}`)
  const sleeve = ({ Long: 'long', Short: 'short', Sleeveless: 'none' } as const)[item.sleeveLength as 'Long'] ?? null, length = ({ 'Full length': 'full', Midi: 'midi', Short: 'short' } as const)[item.garmentLength as 'Midi'] ?? null
  const labels: Labels = {
    group, full, audience, subtype: tidy(item.subcategory, 40), colorName: tidy(item.primaryColor, 30),
    secondary: item.secondaryColors.flatMap(s => { const name = tidy(s.name, 30); return name ? [{ hex: s.hex.toLowerCase(), name }] : [] }).slice(0, 3),
    material: known(item.material, c.material) as Material | null, pattern: known(item.pattern, c.pattern) as Pattern | null, fit: clothing ? (known(item.fit, c.fit) as Fit | null) : null,
    aesthetics: c.aesthetics < UNKNOWN ? [] : codes(item.aesthetics, AESTHETIC_KEYS).slice(0, 3), occasions: c.occasions < UNKNOWN ? [] : codes(item.occasions, OCCASION_KEYS), weather: c.weather < UNKNOWN ? [] : codes(item.weather, WEATHER_KEYS),
    sleeve, length, modest: c.modest < UNKNOWN ? null : item.modestCompatible,
    formality: c.formality < UNKNOWN ? null : item.formality, goodColors: [...new Set(item.matchingColors.map(h => h.toLowerCase()))].slice(0, 4), pairs: codes(item.worksWith, GROUP_KEYS) as Group[],
    confidence: { audience: c.genderCategory, group: c.category, color: c.color, material: c.material, pattern: c.pattern, ...(clothing ? { fit: c.fit } : {}), aesthetics: c.aesthetics, occasions: c.occasions, weather: c.weather, formality: c.formality, modest: c.modest },
    reason: tidy(item.reasoning, 240), by: 'gemini', edited: [],
  }
  const values = Object.values(labels.confidence)
  return { name: tidy(item.name, 45) ?? labels.subtype ?? { en: 'Item', ms: 'Item' }, type, color: item.hexColor.toLowerCase(), tag: audience ?? 0, labels, box: item.box, confidence: values.reduce((a, b) => a + b, 0) / values.length }
}
/**
 * Brings small slips back within the agreed limits and drops an item that is still invalid.
 * A reply where no item is valid stays invalid, so it is reported instead of shown as "nothing found".
 */
export function repair(json: unknown): unknown {
  const reply = json as { items?: unknown }
  if (!Array.isArray(reply?.items)) return json
  const isColor = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), hash = (v: unknown) => (typeof v === 'string' && /^[0-9a-f]{6}$/i.test(v) ? '#' + v : v), array = (v: unknown) => (Array.isArray(v) ? v : [])
  const items = reply.items.slice(0, 8).map((raw: Record<string, unknown>) => {
    const formality = Number(raw?.formality), box = array(raw?.box).map(Number), sure = raw?.confidence as Record<string, number> | undefined
    return {
      ...raw, hexColor: hash(raw?.hexColor), secondaryColors: array(raw?.secondaryColors).map(c => ({ ...c, hex: hash(c?.hex) })).filter(c => isColor(c.hex)).slice(0, 4), matchingColors: array(raw?.matchingColors).map(hash).filter(isColor).slice(0, 5),
      aesthetics: array(raw?.aesthetics).slice(0, 6), occasions: array(raw?.occasions).slice(0, 7), weather: array(raw?.weather).slice(0, 4), worksWith: array(raw?.worksWith).slice(0, 7),
      formality: formality >= 1 ? Math.min(10, Math.round(formality)) : null, box: box.length === 4 && box.every(v => v >= 0 && v <= 1000) && box[2] > box[0] && box[3] > box[1] ? box : [0, 0, 1000, 1000],
      ...(sure ? { confidence: Object.fromEntries(Object.entries(sure).map(([k, v]) => [k, Math.max(0, Math.min(1, v))])) } : {}),
    }
  })
  const valid = items.filter(i => analysisItem.safeParse(i).success)
  return { ...reply, items: valid.length ? valid : items }
}
/** Drops boxes that are empty or repeat another item. */
export function distinct(items: AnalysisItem[]): AnalysisItem[] {
  const area = ([y0, x0, y1, x1]: number[]) => Math.max(0, y1 - y0) * Math.max(0, x1 - x0)
  const overlap = (a: number[], b: number[]) => { const both = area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]); return both / Math.max(1, area(a) + area(b) - both) }
  const kept: AnalysisItem[] = []
  for (const item of items) if (!kept.some(k => k.category === item.category && overlap(k.box, item.box) > .8)) kept.push(item)
  return kept.slice(0, 6)
}
