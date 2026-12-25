import { isHex } from '../color'
import type { Category, Garment, OutfitInput, Tag, Text, TrendInfo, TrendLink } from '../types'

/** Reads the published catalogue. Nothing here is owned until the user says so. */
const BASE = '/catalog/'

export interface LibraryGarment extends Garment {
  thumb: string
  directions: number[]
  occasions: number[]
  /** 0 mild, 1 hot, 2 cool, 3 rain */
  weather: number[]
  footwear: string | null
  /** A dress or a full set such as baju kurung, worn without separate bottoms. */
  full: boolean
  sourceId: string
  sourceUrl: string
}
/** A PAKAI-generated combination. `library` is its stable catalogue ID. */
export type LibraryLook = OutfitInput & { library: string; direction: number; tag: Tag; name: Text; occasionIndex: number }
/** Our recreation of a published trend, never the original outfit. */
export type TrendLook = LibraryLook & { trendId: string; trend: TrendInfo }
export interface LibrarySource { id: string; title: string; url: string; license: string; licenseUrl: string; attribution: string; changes: string }
export interface Library { garments: LibraryGarment[]; looks: LibraryLook[]; trends: TrendLook[]; sources: LibrarySource[] }
export const EMPTY_LIBRARY: Library = { garments: [], looks: [], trends: [], sources: [] }

type Raw = Record<string, unknown>
const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const rows = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(isRaw) : [])
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const numbers = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= max) : [])
const whole = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max ? (v as number) : null)
const text = (v: unknown): Text | null => (isRaw(v) && str(v.en) ? { en: str(v.en), ms: str(v.ms) || str(v.en) } : null)
/** Links come from outside sources, so only secure web addresses are kept. */
const link = (v: unknown) => (str(v).startsWith('https://') ? str(v) : '')
const file = (v: unknown) => (/^(images|thumbs)\/[\w.-]+\.webp$/.test(str(v)) ? BASE + str(v) : '')

function toGarment(r: Raw): LibraryGarment | null {
  const name = text(r.name), type = whole(r.type, 4), photo = file(r.image), source = isRaw(r.source) ? r.source : {}
  if (!str(r.id) || !name || type === null || !photo || !isHex(str(r.color))) return null
  return {
    id: str(r.id), name, type: type as Category, color: str(r.color), tag: (whole(r.tag, 2) ?? 0) as Tag, photo, thumb: file(r.thumb) || photo,
    directions: numbers(r.directions, 5), occasions: numbers(r.occasions, 6), weather: numbers(r.weather, 3), footwear: str(r.footwear) || null, full: r.full === true && type === 0,
    sourceId: str(source.id), sourceUrl: link(source.url),
  }
}
/** Drops a look when any piece is unknown, or when it lacks a top, bottoms or shoes. A full set needs no bottoms. */
function toLook(r: Raw, garments: Map<string, LibraryGarment>): LibraryLook | null {
  const ids = Array.isArray(r.ids) ? r.ids.map(str) : [], pieces = ids.map(id => garments.get(id)), name = text(r.name), full = pieces.some(p => p?.full)
  if (!str(r.id) || !name || new Set(ids).size !== ids.length || pieces.some(p => !p) || [0, 1, 2].some(k => pieces.filter(p => p!.type === k).length !== (k === 1 && full ? 0 : 1))) return null
  const why = text(r.why), tip = text(r.tip)
  return {
    library: str(r.id), ids, name, style: whole(r.style, 3) ?? 0, direction: whole(r.direction, 5) ?? 0, occasionIndex: whole(r.occasion, 6) ?? 3,
    tag: (whole(r.tag, 2) ?? pieces.find(p => p!.tag)?.tag ?? 0) as Tag, ...(why ? { why } : {}), ...(tip ? { tip } : {}),
  }
}
const unique = <V>(list: (V | null)[], key: (v: V) => string) => [...new Map(list.filter((v): v is V => v !== null).map(v => [key(v), v])).values()]

/** Turns the published file into app data. A bad record is skipped and the rest still loads. */
export function readLibrary(data: unknown): Library {
  if (!isRaw(data)) return EMPTY_LIBRARY
  const garments = unique(rows(data.garments).map(toGarment), g => g.id), byId = new Map(garments.map(g => [g.id, g]))
  const trends = rows(data.trends).flatMap(t => {
    const source = isRaw(t.source) ? t.source : {}, url = link(source.url), trendName = text(t.name)
    if (!url || !trendName) return []
    const from: TrendLink = { title: str(source.title), publisher: str(source.publisher), url, date: str(source.date) || null, checked: str(source.checked) || null }
    return rows(t.looks).map(l => { const look = toLook({ ...l, name: l.name ?? t.name, style: l.style ?? t.style }, byId); return look && { ...look, trendId: str(t.id), trend: { platform: Array.isArray(t.platforms) ? t.platforms.map(str).filter(Boolean).join(' & ') : '', link: from } } })
  })
  return {
    garments, looks: unique(rows(data.outfits).map(o => toLook(o, byId)), o => o.library), trends: unique<TrendLook>(trends, o => o.library),
    sources: rows(data.sources).flatMap(s => (link(s.licenseUrl) ? [{ id: str(s.id), title: str(s.title), url: link(s.url), license: str(s.license), licenseUrl: link(s.licenseUrl), attribution: str(s.attribution), changes: str(s.changes) }] : [])),
  }
}
export async function loadLibrary(signal?: AbortSignal): Promise<Library> {
  const response = await fetch(BASE + 'catalog.json', { signal })
  if (!response.ok) throw new Error('Catalogue not available: ' + response.status)
  return readLibrary(await response.json())
}

/** Looks for the chosen model. Looks with tag 0 suit both. */
export const looksFor = <L extends LibraryLook>(looks: L[], preference: Tag) => looks.filter(l => !preference || !l.tag || l.tag === preference)
