/** A private style profile kept in this browser. It adjusts scores and never trains Gemini. */
import { family } from './color'
import { traits, type Field, type Labels } from './labels'
import type { Garment, Tag } from './types'

export interface Wear { ids: string[]; at: number }
export interface Profile {
  /** Points per aesthetic, color family, occasion and garment. */
  aesthetics: Record<number, number>
  colors: Record<string, number>
  occasions: Record<number, number>
  garments: Record<string, number>
  /** Choices made by hand in the profile screen. They count more than anything learned. */
  likedAesthetics: number[]
  likedColors: string[]
  avoidedColors: string[]
  disliked: string[]
  /** Outfits already suggested, newest last. */
  shown: string[]
  worn: Wear[]
  counts: { saved: number; disliked: number; regenerated: number; worn: number; corrected: number }
  corrections: Partial<Record<Field, number>>
  /** The fashion category the user gave each subtype when correcting Gemini. */
  audienceBySubtype: Record<string, Tag>
}
export const EMPTY_PROFILE: Profile = {
  aesthetics: {}, colors: {}, occasions: {}, garments: {}, likedAesthetics: [], likedColors: [], avoidedColors: [], disliked: [], shown: [], worn: [],
  counts: { saved: 0, disliked: 0, regenerated: 0, worn: 0, corrected: 0 }, corrections: {}, audienceBySubtype: {},
}
export const lookKey = (ids: string[]) => [...ids].sort().join('+')
const LIMIT = 20
const bump = <K extends string | number>(all: Record<K, number>, key: K, by: number) => ({ ...all, [key]: Math.max(-LIMIT, Math.min(LIMIT, (all[key] ?? 0) + by)) })

export type Signal = 'save' | 'unsave' | 'wear' | 'dislike' | 'regenerate' | 'select'
const POINTS: Record<Signal, number> = { save: 3, unsave: -2, wear: 2, dislike: -3, regenerate: -.5, select: 1 }

/** Folds one action into the profile. Points are capped so a single habit cannot take over. */
export function learn(p: Profile, signal: Signal, pieces: Garment[], occasion?: number, now = Date.now()): Profile {
  const by = POINTS[signal], ids = pieces.map(g => g.id), key = lookKey(ids)
  let { aesthetics, colors, occasions, garments } = p
  for (const g of pieces) {
    garments = bump(garments, g.id, by)
    colors = bump(colors, family(g.color), by / 2)
    for (const a of traits(g).aesthetics.slice(0, 3)) aesthetics = bump(aesthetics, a, by / 3)
  }
  if (occasion !== undefined && by > 0) occasions = bump(occasions, occasion, 1)
  const counts = { ...p.counts }
  if (signal === 'save') counts.saved++
  if (signal === 'dislike') counts.disliked++
  if (signal === 'regenerate') counts.regenerated++
  if (signal === 'wear') counts.worn++
  return {
    ...p, aesthetics, colors, occasions, garments, counts,
    disliked: signal === 'dislike' ? [...p.disliked.filter(k => k !== key), key].slice(-200) : signal === 'save' || signal === 'wear' ? p.disliked.filter(k => k !== key) : p.disliked,
    worn: signal === 'wear' ? [...p.worn, { ids, at: now }].slice(-300) : p.worn,
  }
}
export const chooseOccasion = (p: Profile, occasion: number): Profile => ({ ...p, occasions: bump(p.occasions, occasion, 1) })
export const remember = (p: Profile, looks: string[][]): Profile => ({ ...p, shown: [...new Set([...p.shown, ...looks.map(lookKey)].reverse())].reverse().slice(-60) })

const subtypeKey = (l: Labels) => l.subtype?.en.trim().toLowerCase() ?? ''
/** Counts manual corrections and remembers how the user sorts each kind of item. */
export function learnCorrections(p: Profile, l: Labels, before: Field[] = []): Profile {
  const fresh = l.edited.filter(f => !before.includes(f))
  if (!fresh.length || l.by !== 'gemini') return p
  const corrections = { ...p.corrections }
  for (const f of fresh) corrections[f] = (corrections[f] ?? 0) + 1
  const key = subtypeKey(l)
  return {
    ...p, corrections, counts: { ...p.counts, corrected: p.counts.corrected + fresh.length },
    audienceBySubtype: fresh.includes('audience') && key && l.audience !== null ? { ...p.audienceBySubtype, [key]: l.audience } : p.audienceBySubtype,
  }
}
/** Applies an earlier correction to a new result of the same kind. The field stays visible and editable. */
export function applyCorrections(p: Profile, l: Labels): Labels {
  const audience = p.audienceBySubtype[subtypeKey(l)]
  return audience === undefined || audience === l.audience ? l : { ...l, audience, confidence: { ...l.confidence, audience: .7 } }
}

/** 0 to 100, where 50 means nothing is known yet. */
export function tasteScore(p: Profile | undefined, pieces: Garment[]): number {
  if (!p || !pieces.length) return 50
  let total = 0
  for (const g of pieces) {
    const color = family(g.color), own = traits(g).aesthetics
    total += (p.garments[g.id] ?? 0) * 1.2 + (p.colors[color] ?? 0) + own.slice(0, 3).reduce((n, a) => n + (p.aesthetics[a] ?? 0), 0) * .8
    if (own.some(a => p.likedAesthetics.includes(a))) total += 14
    if (p.likedColors.includes(color)) total += 12
    if (p.avoidedColors.includes(color)) total -= 45
  }
  return Math.max(0, Math.min(100, 50 + total / pieces.length))
}
export const wornRecently = (p: Profile | undefined, ids: string[], days = 3, now = Date.now()) => !!p?.worn.some(w => now - w.at < days * 864e5 && lookKey(w.ids) === lookKey(ids))
export const timesWorn = (p: Profile, id: string) => p.worn.filter(w => w.ids.includes(id)).length
const top = (all: Record<string, number>, n: number) => Object.entries(all).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k)
export const summary = (p: Profile) => ({ aesthetics: top(p.aesthetics, 4).map(Number), colors: top(p.colors, 4), occasions: top(p.occasions, 3).map(Number), garments: top(p.garments, 3) })
