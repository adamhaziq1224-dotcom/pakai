import type { WireGarment } from './contracts'
import { EMPTY_LABELS, traits, type Fit, type Group, type Labels, type Material, type Pattern } from './labels'
import type { Category, Garment } from './types'

/** The text-only form of a garment that may leave the device. It never contains the photo. */
export function toWire(g: Garment): WireGarment {
  const l = traits(g)
  return {
    id: g.id, name: g.name.en.slice(0, 60), type: g.type, color: g.color, tag: g.tag,
    labels: { full: l.full, audience: l.audience, subtype: l.subtype?.en.slice(0, 60) ?? null, material: l.material, pattern: l.pattern, fit: l.fit, aesthetics: l.aesthetics, occasions: l.occasions, weather: l.weather, formality: l.formality, sleeve: l.sleeve ?? null, length: l.length ?? null, modest: l.modest ?? null },
  }
}
export function fromWire(g: WireGarment): Garment {
  const l = g.labels
  const labels: Labels | undefined = l && { ...EMPTY_LABELS, ...l, group: g.type as Group, subtype: l.subtype ? { en: l.subtype, ms: l.subtype } : null, material: l.material as Material | null, pattern: l.pattern as Pattern | null, fit: l.fit as Fit | null }
  return { id: g.id, name: { en: g.name, ms: g.name }, type: g.type as Category, color: g.color, tag: g.tag, ...(labels ? { labels } : {}) }
}
