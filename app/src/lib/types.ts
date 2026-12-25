import type { Labels } from './labels'

export type Lang = 'en' | 'ms'
export type Text = { en: string; ms: string }

/** 0 top, 1 bottom, 2 shoes, 3 outerwear, 4 extra */
export type Category = 0 | 1 | 2 | 3 | 4
/** 0 unisex or no preference, 1 male, 2 female */
export type Tag = 0 | 1 | 2

export interface Garment {
  id: string
  name: Text
  type: Category
  color: string
  tag: Tag
  /** Index in the starter clothes sheets. Uploads and library pieces leave it undefined. */
  sample?: number
  /** Object URL of an uploaded photo. */
  photo?: string
  /** True for a placeholder that stands in for a removed garment. */
  deleted?: boolean
  /** Detailed labels from Gemini, the catalogue or the user. Older records have none. */
  labels?: Labels
  /** Changes whenever the photo or details change, so generated pictures can be cached safely. */
  version?: number
}

/** The user's fashion preference. It sets priority and never hides owned clothes. */
export type Fashion = 'male' | 'female' | 'unisex' | 'all'

export interface Prefs {
  destination: number
  direction: number
  upgrade: 0 | 1
  palette: number
  custom: boolean
  swatches: string[]
  /** 0 palette, 1 tonal, 2 contrast */
  rule: number
  /** 0 mild, 1 hot, 2 cool, 3 rain */
  weather: number
  /** 0 any, 1 sneakers, 2 dressy */
  shoe: number
  extras: 0 | 1
}

export interface Snapshot { id: string; name: Text; type: Category }

export interface TrendLink { title: string; publisher: string; url: string; date: string | null; checked: string | null }
export interface TrendInfo { platform: string; link: TrendLink }

/** The common shape behind suggested, popular, library, shopping and saved looks. */
export interface OutfitInput {
  ids: string[]
  style: number
  name?: Text
  occasion?: Text
  why?: Text
  tip?: Text
  /** Catalog IDs of optional purchases. These are never owned. */
  buy?: number[]
  /** Stable catalogue ID of an Outfit Library or trend look. */
  library?: string
  trend?: TrendInfo
  /** Index of the wide photo that shows this exact outfit. */
  pic?: number
  plan?: { palette: Text }
  savedId?: string
  /** Occasion and style direction codes the look was made for. */
  occasionId?: number
  directionId?: number
  /** Preferences the look was made for. */
  prefs?: Prefs
  snapshot?: Snapshot[]
}

export interface Outfit extends OutfitInput {
  name: Text
  occasion: Text
  why: Text
  tip: Text
  buy: number[]
  pieces: Garment[]
  missing: string[]
  count: number
}

export interface SavedLook {
  id: string
  createdAt: number
  ids: string[]
  snapshot: Snapshot[]
  style: number
  name: Text
  occasion: Text
  why: Text
  tip: Text
  buy: number[]
  mine: boolean
  prefs?: Prefs
  occasionId?: number
  directionId?: number
}
