/** Request and reply shapes shared by the browser and the server routes. */
import { z } from 'zod'
import { AESTHETIC_KEYS, AUDIENCE_KEYS, FIT_KEYS, GROUP_KEYS, MATERIAL_KEYS, OCCASION_KEYS, PATTERN_KEYS, WEATHER_KEYS, WORN_AS } from './labels'

const id = z.string().min(1).max(60)
const tag = z.union([z.literal(0), z.literal(1), z.literal(2)])
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const codes = (max: number) => z.array(z.number().int().min(0).max(max)).max(max + 1)
/** What the stylist needs to know about a piece. It never includes the photo. */
export const wireLabels = z.object({
  full: z.boolean(), audience: tag.nullable(), subtype: z.string().max(60).nullable(), material: z.enum(MATERIAL_KEYS).nullable(), pattern: z.enum(PATTERN_KEYS).nullable(), fit: z.enum(FIT_KEYS).nullable(),
  aesthetics: codes(14), occasions: codes(6), weather: codes(3), formality: z.number().int().min(1).max(10).nullable(),
  sleeve: z.enum(['long', 'short', 'none']).nullish(), length: z.enum(['full', 'midi', 'short']).nullish(), modest: z.boolean().nullish(),
})
export const wireGarment = z.object({ id, name: z.string().trim().min(1).max(60), type: z.number().int().min(0).max(4), color, tag, labels: wireLabels.optional() })
export type WireGarment = z.infer<typeof wireGarment>

const context = {
  wardrobe: z.array(wireGarment).max(300),
  destination: z.number().int().min(0).max(6),
  direction: z.number().int().min(0).max(5),
  weather: z.number().int().min(0).max(3),
  shoe: z.number().int().min(0).max(2),
  extras: z.union([z.literal(0), z.literal(1)]),
  /** The selected collection. The server applies it again before and after asking Gemini. */
  fashion: z.enum(['male', 'female']),
  modest: z.boolean().default(true),
  palette: z.array(color).length(4),
}
/** Short, readable hints from the local style profile. */
const taste = z.object({ likes: z.array(z.string().max(40)).max(12), avoids: z.array(z.string().max(40)).max(12) }).default({ likes: [], avoids: [] })
export const styleRequest = z.object({ ...context, taste, avoidIds: z.array(z.array(id).max(8)).max(20).default([]), pin: id.nullable(), upgrades: z.array(z.number().int().min(0).max(8)).max(9) })
export const shoppingRequest = z.object({ ...context, options: z.array(z.number().int().min(0).max(8)).max(9) })
export type StyleRequest = z.input<typeof styleRequest>
export type ShoppingRequest = z.input<typeof shoppingRequest>

export const MAX_IMAGE_BYTES = 3_000_000
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const classifyRequest = z.object({ mimeType: z.enum(IMAGE_TYPES), data: z.string().min(16).max(Math.ceil(MAX_IMAGE_BYTES / 3) * 4) })

const text = z.object({ en: z.string().min(1), ms: z.string().min(1) })
const sure = z.number().min(0).max(1)
const named = z.object({ name: text, hex: color })
/** One detected garment, in the structured form Gemini returns. */
export const analysisItem = z.object({
  name: text,
  category: z.enum(GROUP_KEYS),
  wornAs: z.enum(WORN_AS),
  subcategory: text,
  /** What was seen, written before the category is chosen. */
  designEvidence: z.string(),
  genderCategory: z.enum(AUDIENCE_KEYS),
  primaryColor: text,
  hexColor: color,
  secondaryColors: z.array(named).max(4),
  material: z.enum(MATERIAL_KEYS),
  pattern: z.enum(PATTERN_KEYS),
  fit: z.enum(FIT_KEYS),
  sleeveLength: z.enum(['Long', 'Short', 'Sleeveless', 'Not applicable', 'Unknown']),
  garmentLength: z.enum(['Full length', 'Midi', 'Short', 'Not applicable', 'Unknown']),
  /** Loose, opaque and long enough for tutup aurat styling. */
  modestCompatible: z.boolean(),
  aesthetics: z.array(z.enum(AESTHETIC_KEYS)).max(6),
  occasions: z.array(z.enum(OCCASION_KEYS)).max(7),
  weather: z.array(z.enum(WEATHER_KEYS)).max(4),
  formality: z.number().int().min(1).max(10).nullable(),
  matchingColors: z.array(color).max(5),
  worksWith: z.array(z.enum(GROUP_KEYS)).max(7),
  confidence: z.object({ genderCategory: sure, category: sure, color: sure, material: sure, pattern: sure, fit: sure, aesthetics: sure, occasions: sure, weather: sure, formality: sure, modest: sure }),
  reasoning: text,
  /** ymin, xmin, ymax, xmax from 0 to 1000. */
  box: z.array(z.number().min(0).max(1000)).length(4),
})
export type AnalysisItem = z.infer<typeof analysisItem>
export const PHOTO_ISSUES = ['none', 'dark', 'blurry', 'partly_hidden'] as const
export const classifyReply = z.object({ items: z.array(analysisItem).max(8), photoIssue: z.enum(PHOTO_ISSUES) })
export type ClassifyReply = z.infer<typeof classifyReply>

const picture = { mimeType: z.enum(IMAGE_TYPES), data: z.string().min(16).max(1_400_000) }
export const tryOnRequest = z.object({ model: z.enum(['male', 'female']), pieces: z.array(z.object({ name: z.string().trim().min(1).max(60), type: z.number().int().min(0).max(4), gender: z.enum(['male', 'female', 'unisex']), ...picture })).min(2).max(8) })
export type TryOnRequest = z.infer<typeof tryOnRequest>
export const tryOnReply = z.object({ mimeType: z.enum(IMAGE_TYPES), data: z.string().min(16) })

export const styleReply = z.object({
  ideas: z.array(z.object({ ids: z.array(id).max(8), name: text.optional(), why: text, tip: text })).min(1).max(3),
  upgrade: z.object({ id: z.number().int().min(0).max(8), reason: text }).nullable(),
})
export type StyleReply = z.infer<typeof styleReply>
export const shoppingReply = z.object({
  items: z.array(z.object({
    /** A catalog ID with a sample photo, or null for a new idea. */
    catalog: z.number().int().min(0).max(8).nullable(),
    name: text, gender: z.enum(['male', 'female', 'unisex']), type: z.number().int().min(0).max(4), search: z.string().min(1), store: z.string(), reason: text,
  })).max(6),
})
export type ShoppingReply = z.infer<typeof shoppingReply>
export type ShoppingIdea = ShoppingReply['items'][number]

export type ApiCode = 'missing_key' | 'no_quota' | 'bad_key' | 'rate_limited' | 'timeout' | 'invalid_reply' | 'upstream' | 'bad_request' | 'offline' | 'cancelled'
