import type { PhotoView } from './clean'
import type { ClassifyReply } from './contracts'
import type { Labels } from './labels'
import { EMPTY_PROFILE, type Profile } from './profile'
import type { Category, Fashion, Garment, Lang, SavedLook, Tag, Text } from './types'

/** Local records. Photos stay in this browser unless the user asks Gemini to analyze one. */
export interface GarmentRecord {
  id: string; name: Text; type: Category; color: string; tag: Tag; photo: Blob; createdAt: number; updatedAt?: number; labels?: Labels
  /** The photo before cleaning or turning, and what was done to it. Missing when the photo is as uploaded. */
  original?: Blob; view?: PhotoView
}
export interface Settings {
  /** True shows My wardrobe on the Wardrobe tab, false the Outfit Library. */
  lang: Lang; mine: boolean; preference: Tag; pin: string | null; bookmarks: number[]
  /** The selected collection for every page. Starts as male and is changed in Settings. */
  fashion: Fashion
  /** Full coverage (tutup aurat) for women's outfits. */
  modest: boolean
  /** Follows the fashion choice. Kept so older settings still load. */
  model: 1 | 2
  /** True sends new photos to Gemini automatically, false waits for a tap, null has not been asked. */
  autoAnalyze: boolean | null
  /** Catalogue garments the user marked "I own this", by catalogue ID. */
  ownedLibrary: string[]
  /** Outfit Library bookmarks, by catalogue outfit ID. */
  libraryBookmarks: string[]
  /** Where Pakai AI takes clothes from. */
  styleFrom: 'wardrobe' | 'library'
}
export const DEFAULT_SETTINGS: Settings = { lang: 'en', mine: true, preference: 0, pin: null, bookmarks: [], fashion: 'male', modest: true, model: 1, autoAnalyze: null, ownedLibrary: [], libraryBookmarks: [], styleFrom: 'wardrobe' }

const NAME = 'pakai', VERSION = 2
type Store = 'garments' | 'looks' | 'settings' | 'analysis' | 'renders'
let connection: Promise<IDBDatabase> | null = null

const done = <R>(request: IDBRequest<R>) => new Promise<R>((resolve, reject) => {
  request.onsuccess = () => resolve(request.result)
  request.onerror = () => reject(request.error)
})
function open() {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION)
    request.onupgradeneeded = () => {
      // Only missing stores are added. Existing garments, photos and looks are never rewritten.
      const has = request.result.objectStoreNames
      for (const store of ['garments', 'looks'] as const) if (!has.contains(store)) request.result.createObjectStore(store, { keyPath: 'id' })
      if (!has.contains('settings')) request.result.createObjectStore('settings')
      for (const store of ['analysis', 'renders'] as const) if (!has.contains(store)) request.result.createObjectStore(store, { keyPath: 'key' })
    }
    request.onsuccess = () => {
      request.result.onclose = () => { connection = null }
      request.result.onversionchange = () => { request.result.close(); connection = null }
      resolve(request.result)
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Storage is blocked by another tab'))
  }).catch(error => { connection = null; throw error })
  return connection
}
/** Resolves only after the transaction commits, so a full disk is reported as a failure. */
async function write(store: Store, action: (target: IDBObjectStore) => void) {
  const db = await open()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    tx.oncomplete = () => resolve()
    tx.onabort = tx.onerror = () => reject(tx.error)
    action(tx.objectStore(store))
  })
}
export async function loadAll() {
  const db = await open(), tx = db.transaction(['garments', 'looks', 'settings'])
  const [garments, looks, settings, profile] = await Promise.all([
    done<GarmentRecord[]>(tx.objectStore('garments').getAll()), done<SavedLook[]>(tx.objectStore('looks').getAll()), done<Partial<Settings> | undefined>(tx.objectStore('settings').get('app')), done<Partial<Profile> | undefined>(tx.objectStore('settings').get('profile')),
  ])
  // Earlier versions asked a question first and also offered Unisex and Explore All. Those users start as male, or keep an older female choice.
  const chosen = settings?.fashion === 'male' || settings?.fashion === 'female', fashion: Fashion = chosen ? settings!.fashion! : settings?.preference === 2 ? 'female' : 'male'
  return {
    garments: garments.sort((a, b) => a.createdAt - b.createdAt), looks: looks.sort((a, b) => b.createdAt - a.createdAt),
    settings: { ...DEFAULT_SETTINGS, ...settings, fashion, model: fashion === 'female' ? 2 : 1 } as Settings,
    profile: { ...EMPTY_PROFILE, ...profile, counts: { ...EMPTY_PROFILE.counts, ...profile?.counts } } as Profile,
  }
}
export const putGarment = (record: GarmentRecord) => write('garments', s => { s.put(record) })
export const deleteGarment = (id: string) => write('garments', s => { s.delete(id) })
export const putLook = (look: SavedLook) => write('looks', s => { s.put(look) })
export const deleteLook = (id: string) => write('looks', s => { s.delete(id) })
export const putSettings = (settings: Settings) => write('settings', s => { s.put(settings, 'app') })

export const putProfile = (profile: Profile) => write('settings', s => { s.put(profile, 'profile') })

/** Finished Gemini results, kept so the same photo or outfit is not paid for twice. */
interface Kept { key: string; at: number }
async function recall<V extends Kept>(store: 'analysis' | 'renders', key: string): Promise<V | null> {
  try { return (await done<V | undefined>((await open()).transaction(store).objectStore(store).get(key))) ?? null } catch { return null }
}
async function keep(store: 'analysis' | 'renders', value: Kept, limit: number) {
  try {
    await write(store, s => { s.put(value) })
    const all = await done<Kept[]>((await open()).transaction(store).objectStore(store).getAll())
    if (all.length > limit) await write(store, s => { all.sort((a, b) => a.at - b.at).slice(0, all.length - limit).forEach(v => s.delete(v.key)) })
  } catch { /* A cache that cannot be written only costs one more request. */ }
}
export const getAnalysis = async (key: string) => (await recall<Kept & { reply: ClassifyReply }>('analysis', key))?.reply ?? null
export const putAnalysis = (key: string, reply: ClassifyReply) => keep('analysis', { key, at: Date.now(), reply } as Kept, 150)
export const getRender = async (key: string) => (await recall<Kept & { image: Blob }>('renders', key))?.image ?? null
/** Pictures made before the collection rule could show the wrong clothes, so they are removed. */
export const dropRenders = async (current: string) => {
  try { await write('renders', s => { const keys = s.getAllKeys(); keys.onsuccess = () => keys.result.forEach(k => { if (!String(k).split('|')[0].endsWith(current)) s.delete(k) }) }) } catch { /* They are never shown again either way. */ }
}
export const putRender = (key: string, image: Blob) => keep('renders', { key, at: Date.now(), image } as Kept, 40)

export const toGarment = (record: GarmentRecord, photo: string): Garment => ({
  id: record.id, name: record.name, type: record.type, color: record.color, tag: record.tag, photo, version: record.updatedAt ?? record.createdAt, ...(record.labels ? { labels: record.labels } : {}),
})
