import { tryOnRequest } from '@/lib/contracts'
import { CATEGORIES } from '@/lib/i18n'
import { isGenderCompatible } from '@/lib/eligible'
import { RouteError, checkImage, clip, generateImage, route } from '@/lib/server/gemini'
import { MODEL_PHOTOS } from '@/lib/server/models'
import { TRYON_PROMPT } from '@/lib/server/prompts'

/** Dresses one of the two fixed virtual models in the actual garments. The browser caches the picture. */
export const POST = route(tryOnRequest, 5_000_000, async ({ model, pieces }, signal) => {
  if (pieces.some(p => !isGenderCompatible(p, model))) throw new RouteError('bad_request', 400)
  for (const p of pieces) checkImage(p.data, p.mimeType, 1_000_000)
  return generateImage({
    signal, aspectRatio: '3:4',
    parts: [
      { text: TRYON_PROMPT }, { text: 'Virtual model:' }, { inlineData: { mimeType: 'image/jpeg', data: MODEL_PHOTOS[model] } },
      ...[...pieces].sort((a, b) => a.type - b.type).flatMap(p => [{ text: `${CATEGORIES[p.type].en}: ${JSON.stringify(clip(p.name, 60))}` }, { inlineData: { mimeType: p.mimeType, data: p.data } }]),
    ],
  })
})
