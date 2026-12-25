import { checkAudience } from './eligible'
import { inferLabels } from './labels'
import type { GarmentRecord } from './db'

/**
 * Brings a saved garment up to the current collection rule. Photos, names and the user's own corrections are never changed.
 * A piece without a clear collection becomes unknown and waits for the user, because a guess could put it in the wrong outfits.
 * Running it again gives the same result.
 */
export function migrateGarment(r: GarmentRecord): GarmentRecord {
  const text = `${r.name.en} ${r.name.ms} ${r.labels?.subtype?.en ?? ''}`
  // Before labels existed, 0 was also the default, so only Male or Female shows a real choice.
  if (!r.labels) {
    const audience = r.tag || checkAudience(null, text)
    return { ...r, tag: audience ?? 0, labels: { ...inferLabels(r), audience, edited: r.tag ? ['audience'] : [] } }
  }
  const audience = r.labels.edited.includes('audience') ? r.labels.audience : checkAudience(r.labels.audience, text)
  return audience === r.labels.audience && r.tag === (audience ?? 0) ? r : { ...r, tag: audience ?? 0, labels: { ...r.labels, audience } }
}
