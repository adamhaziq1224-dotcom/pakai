'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { readItem, type Detected } from '@/lib/analysis'
import { failureCode, fetchStatus, requestClassify, requestShopping, requestStyle, requestTryOn } from '@/lib/api'
import type { ApiCode, ShoppingRequest } from '@/lib/contracts'
import * as db from '@/lib/db'
import { CATALOG } from '@/lib/data/catalog'
import { SAMPLE_GARMENTS } from '@/lib/data/garments'
import { EMPTY_LIBRARY, loadLibrary, type LibraryLook } from '@/lib/data/library'
import { PRESETS } from '@/lib/data/presets'
import { SAMPLE_LOOKS, SAMPLE_TRENDS } from '@/lib/data/samples'
import type { Shown } from './PhotoTools'
import type { PhotoView } from '@/lib/clean'
import { buzz } from '@/lib/haptics'
import { OCCASIONS, T } from '@/lib/i18n'
import { FAMILIES } from '@/lib/color'
import { cropPhoto, fromBase64, garmentPicture, toBase64, type Prepared } from '@/lib/image'
import { AESTHETICS, catalogLabels, type Labels } from '@/lib/labels'
import { EMPTY_PROFILE, applyCorrections, chooseOccasion, learn, learnCorrections, lookKey, remember, summary, type Profile, type Signal } from '@/lib/profile'
import { genderOf, isGenderCompatible, suitsSelection } from '@/lib/eligible'
import { migrateGarment } from '@/lib/migrate'
import { toWire } from '@/lib/wire'
import {
  DEFAULT_PREFS, buildLook, completeOutfit, isValidOutfit, mergeIdeas, missingSlots, nextLook, pool, sameLook, savedToInput, shoppingIds, targets, upgradeId, upgradePool, validLooks, shortlist, withLibrary, type Ctx, type Suggestion,
} from '@/lib/matching'
import type { Category, Fashion, Garment, OutfitInput, Prefs, SavedLook, Tag, Text } from '@/lib/types'

export interface ShopItem { catalog: number | null; name: Text; type: Category; search: string; store: string; reason: Text }
export type View =
  | { page: number; kind: 'root' }
  | { page: number; kind: 'browse'; section: number }
  | { page: number; kind: 'samples' }
  | { page: number; kind: 'profile' }
  | { page: number; kind: 'credits' }
  | { page: number; kind: 'garment'; id: string; removing?: boolean }
  | { page: number; kind: 'edit'; id: string }
  | { page: number; kind: 'product'; item: ShopItem }
export interface Draft {
  photo: Prepared | null; name: string; bilingual: Text | null; type: Category; color: string; tag: Tag; origin: 'none' | 'gemini' | 'demo'
  labels: Labels | null
  /** The full photo and everything Gemini found in it. */
  source: Prepared | null
  found: Detected[]
  chosen: number
  saved: number[]
  issue: 'none' | 'dark' | 'blurry' | 'partly_hidden'
  /** The cleaned or turned photo. The untouched one stays in `photo`. */
  view: PhotoView; shown: Shown | null; cleaning: boolean
}
export const EMPTY_DRAFT: Draft = { photo: null, name: '', bilingual: null, type: 0, color: '#7890af', tag: 0, origin: 'none', labels: null, source: null, found: [], chosen: -1, saved: [], issue: 'none', view: { original: false, turns: 0 }, shown: null, cleaning: false }

export interface Plan {
  status: 'loading' | 'ready'
  source: 'gemini' | 'local'
  /** Why Gemini was not used. */
  note: ApiCode | null
  ideas: Suggestion[]
  index: number
  /** Every outfit shown in this result, so Try another never repeats one early. */
  seen: string[][]
  upgrade: { id: number; reason?: Text } | null
  compare: string[] | null
}
interface Shop { status: 'idle' | 'loading' | 'ready' | 'failed'; items: ShopItem[]; note: ApiCode | null }
/** A picture of the virtual model wearing one outfit. */
export interface Render { status: 'loading' | 'ready' | 'failed'; url?: string; note?: ApiCode }
const NO_SHOP: Shop = { status: 'idle', items: [], note: null }

/** Raise this when generated pictures may no longer match their clothes. */
const RENDERS = '-3'
const newId = () => globalThis.crypto?.randomUUID?.() ?? 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
export const catalogShopItem = (id: number): ShopItem => {
  const c = CATALOG[id]
  return { catalog: id, name: c.name, type: c.type, search: c.name.en, store: c.store, reason: c.reason }
}

function useAppState() {
  const [ready, setReady] = useState(false)
  const [online, setOnline] = useState(false)
  const [settings, setSettings] = useState(db.DEFAULT_SETTINGS)
  const [records, setRecords] = useState<db.GarmentRecord[]>([])
  const [uploads, setUploads] = useState<Garment[]>([])
  const [looks, setLooks] = useState<SavedLook[]>([])
  const [storageError, setStorageError] = useState(false)
  const [stack, setStack] = useState<View[]>([{ page: 0, kind: 'root' }])
  const [prefs, setPrefsState] = useState<Prefs>(DEFAULT_PREFS)
  const [aiTab, setAiTabState] = useState(0)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [shop, setShop] = useState<Shop>(NO_SHOP)
  const [viewer, setViewer] = useState<OutfitInput | null>(null), [holding, setHolding] = useState<OutfitInput | null>(null)
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT)
  const [message, setMessage] = useState<Text | null>(null)
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE)
  const [library, setLibrary] = useState({ ...EMPTY_LIBRARY, looks: [...PRESETS, ...SAMPLE_LOOKS], trends: SAMPLE_TRENDS }), [libraryState, setLibraryState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [renders, setRenders] = useState<Record<string, Render>>({})
  const job = useRef<AbortController | null>(null), shopJob = useRef<AbortController | null>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const { lang, mine, pin, ownedLibrary, libraryBookmarks, styleFrom, modest } = settings, fashion = settings.fashion
  /** One choice drives the clothes and the model on every page. */
  const model: 1 | 2 = fashion === 'male' ? 1 : 2
  const t = useCallback((en: string, ms: string) => (lang === 'ms' ? ms : en), [lang])
  const tx = useCallback((text: Text) => text[lang], [lang])
  const toast = useCallback((text: Text) => {
    setMessage(text)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMessage(null), 3500)
  }, [])

  /** The library is public clothing. It joins the wardrobe only through "I own this". */
  const readCatalogue = useCallback(async () => {
    setLibraryState('loading')
    try {
      const [data, extra] = await Promise.all([loadLibrary(), fetch('/catalog-labels.json').then(r => (r.ok ? r.json() : {})).catch(() => ({})) as Promise<Record<string, Labels>>])
      const made = <L extends LibraryLook>(l: L): L => ({ ...l, occasionId: l.occasionIndex, directionId: l.direction })
      setLibrary({ ...data, garments: data.garments.map(g => ({ ...g, labels: extra[g.id] ?? catalogLabels(g) })), looks: [...PRESETS, ...(data.looks.length ? data.looks.map(l => ({ ...made(l), occasion: OCCASIONS[l.occasionIndex] })) : SAMPLE_LOOKS)], trends: data.trends.length ? data.trends : SAMPLE_TRENDS })
      setLibraryState('ready')
    } catch { setLibraryState('failed') }
  }, [])
  useEffect(() => {
    let live = true
    db.loadAll().then(data => {
      if (!live) return
      const garments = data.garments.map(migrateGarment)
      garments.forEach((g, i) => { if (g !== data.garments[i]) db.putGarment(g).catch(() => {}) })
      void db.dropRenders(RENDERS)
      setRecords(garments)
      setUploads(garments.map(r => db.toGarment(r, URL.createObjectURL(r.photo))))
      setLooks(data.looks)
      setSettings(data.settings)
      setProfile(data.profile)
    }).catch(() => live && setStorageError(true)).finally(() => live && setReady(true))
    fetchStatus().then(value => live && setOnline(value))
    void readCatalogue()
    return () => { live = false }
  }, [readCatalogue])
  useEffect(() => { document.documentElement.lang = lang }, [lang])

  /** Runs a save and shows a lasting notice when the browser refuses it. */
  const persist = useCallback(async (save: Promise<void>) => {
    try { await save; return true } catch { setStorageError(true); return false }
  }, [])
  const patchSettings = useCallback((change: Partial<db.Settings>) => {
    const next = { ...settings, ...change }
    setSettings(next)
    void persist(db.putSettings(next))
  }, [settings, persist])

  /** Updates the local style profile and saves it. */
  const teach = (change: (p: Profile) => Profile) => setProfile(p => { const next = change(p); if (next !== p) void persist(db.putProfile(next)); return next })
  const everything: Garment[] = useMemo(() => [...SAMPLE_GARMENTS, ...uploads, ...library.garments], [uploads, library])
  const inventory: Garment[] = useMemo(() => { const own = new Set(ownedLibrary); return [...[...SAMPLE_GARMENTS, ...library.garments].filter(g => own.has(g.id)), ...uploads] }, [uploads, library, ownedLibrary])
  const ctx: Ctx = useMemo(() => {
    const next = { prefs, inventory, pin: null, fashion, modest, profile }
    // A fixed piece from the other collection waits until that collection is chosen again.
    return { ...next, pin: pool(next).some(g => g.id === pin) ? pin : null }
  }, [prefs, inventory, pin, fashion, modest, profile])
  /** The clothes chosen in Pakai AI: the wardrobe, or every example piece in the Outfit Library. */
  const sourceCtx: Ctx = useMemo(() => {
    if (styleFrom === 'wardrobe') return ctx
    const next: Ctx = { ...ctx, prefs: { ...prefs, upgrade: 0 }, inventory: everything.filter(g => !g.version), pin: null }
    return { ...next, pin: pool(next).some(g => g.id === pin) ? pin : null }
  }, [ctx, styleFrom, prefs, everything, pin])
  /** What an outfit is made from. A wardrobe without a top, bottoms or shoes gets library pieces in those places only. */
  const styleCtx = useMemo(() => (styleFrom === 'wardrobe' ? withLibrary(ctx, everything) : sourceCtx), [ctx, sourceCtx, styleFrom, everything])
  /** Owned clothes for the selected collection. The full inventory stays available on the Wardrobe tab. */
  const closet = useMemo(() => inventory.filter(g => isGenderCompatible({ gender: genderOf(g) }, fashion)), [inventory, fashion])
  const catalogue = useMemo(() => {
    const byId = new Map(everything.map(g => [g.id, g])), find = (ids: string[]) => ids.flatMap(id => byId.get(id) ?? [])
    return { ...library, garments: [...library.garments, ...SAMPLE_GARMENTS] as Garment[], looks: validLooks(library.looks, ctx, find), trends: validLooks(library.trends, ctx, find) }
  }, [library, everything, ctx])
  const view = stack[stack.length - 1]

  const clearPlan = () => { job.current?.abort(); job.current = null; setPlan(null) }
  const clearShop = () => { shopJob.current?.abort(); shopJob.current = null; setShop(NO_SHOP) }
  /** Every change of inputs drops the previous result. A new one needs Create my outfit. */
  const invalidate = () => { clearPlan(); clearShop() }

  const go = (page: number) => { setViewer(null); setHolding(null); clearPlan(); setAiTabState(0); setStack([{ page, kind: 'root' }]) }
  const push = (next: View) => { setViewer(null); setHolding(null); setStack(s => [...s, next]) }
  const back = () => setStack(s => (s.length > 1 ? s.slice(0, -1) : s))
  const setAiTab = (tab: number) => { clearPlan(); setAiTabState(tab); setStack([{ page: 2, kind: 'root' }]) }

  const setPrefs = (change: Partial<Prefs>) => { invalidate(); setPrefsState(p => ({ ...p, ...change })) }
  /** Switches the Wardrobe tab between My wardrobe and the Outfit Library. Styling always uses owned pieces. */
  const setSource = (next: boolean) => { if (next !== mine) patchSettings({ mine: next }) }
  const setStyleFrom = (next: 'wardrobe' | 'library') => { if (next === styleFrom) return; invalidate(); patchSettings({ styleFrom: next }) }
  const setOwned = (id: string, own: boolean) => {
    if (own) buzz('done')
    invalidate()
    patchSettings({ ownedLibrary: own ? [...ownedLibrary.filter(k => k !== id), id] : ownedLibrary.filter(k => k !== id), ...(!own && pin === id ? { pin: null } : {}) })
    toast(own ? T('Added to your wardrobe.', 'Ditambah ke almari anda.') : T('Removed from your wardrobe.', 'Dibuang daripada almari anda.'))
  }
  const setPin = (id: string | null) => { invalidate(); patchSettings({ pin: id }) }
  const setFashion = (next: Fashion) => {
    invalidate()
    if (viewer && !suitsSelection(piecesOf(viewer), next)) setViewer(null)
    patchSettings({ fashion: next, model: next === 'male' ? 1 : 2 })
  }
  const setModest = (next: boolean) => { invalidate(); patchSettings({ modest: next }) }
  const piecesOf = (raw: OutfitInput) => raw.ids.flatMap(id => everything.find(g => g.id === id) ?? [])
  const note = (signal: Signal, raw: OutfitInput) => teach(p => learn(p, signal, piecesOf(raw), raw.occasionId))

  const stylePiece = (id: string) => { invalidate(); note('select', { ids: [id], style: 0 }); patchSettings({ pin: id, styleFrom: 'wardrobe' }); go(2) }
  /** Fills the form with a library look's occasion and style, so Pakai AI can remake it from owned clothes. */
  const styleLike = (look: OutfitInput) => {
    invalidate()
    if (styleFrom !== 'wardrobe') patchSettings({ styleFrom: 'wardrobe' })
    if (look.occasionId !== undefined && look.directionId !== undefined) setPrefsState(p => ({ ...p, destination: look.occasionId!, direction: look.directionId! }))
    go(2)
  }
  const restyle = (look: OutfitInput) => {
    const saved = looks.find(l => l.id === look.savedId)
    invalidate()
    patchSettings({ pin: null })
    if (saved?.prefs) setPrefsState(saved.prefs)
    go(2)
  }

  const wire = (from: Ctx = ctx): Omit<ShoppingRequest, 'options'> => ({
    wardrobe: (from === ctx || styleFrom === 'wardrobe' ? pool(from).slice(-300) : shortlist(from)).map(toWire),
    destination: prefs.destination, direction: prefs.direction, weather: prefs.weather, shoe: prefs.shoe, extras: prefs.extras, fashion, modest, palette: targets(prefs),
  })
  /** Readable likes and dislikes for the stylist. No photos, history or dates are included. */
  const tasteHints = () => {
    const s = summary(profile), color = (key: string) => FAMILIES.find(f => f.key === key)?.name.en ?? key
    return { likes: [...new Set([...profile.likedAesthetics, ...s.aesthetics].map(i => AESTHETICS[i].en).concat([...profile.likedColors, ...s.colors].map(color)))].slice(0, 12), avoids: profile.avoidedColors.map(color).slice(0, 12) }
  }
  const createOutfit = async () => {
    clearPlan()
    setAiTabState(0)
    teach(p => chooseOccasion(p, prefs.destination))
    const ids = buildLook(styleCtx), local = upgradeId(styleCtx)
    const base: Plan = { status: 'ready', source: 'local', note: null, ideas: [{ ids, by: 'local' }], index: 0, seen: [ids], upgrade: local === null ? null : { id: local }, compare: null }
    const show = (next: Plan) => { setPlan(next); if (!missingSlots(next.ideas[0].ids, styleCtx.inventory).length) teach(p => remember(p, [next.ideas[0].ids])) }
    if (missingSlots(ids, styleCtx.inventory).length) return show(base)
    if (!online) return show({ ...base, note: 'missing_key' })
    const controller = new AbortController()
    job.current = controller
    setPlan({ ...base, status: 'loading' })
    try {
      const reply = await requestStyle({ ...wire(styleCtx), taste: tasteHints(), avoidIds: profile.disliked.slice(-20).map(k => k.split('+')).filter(k => k.length <= 8), pin: styleCtx.pin, upgrades: styleCtx.prefs.upgrade ? upgradePool(styleCtx) : [] }, controller.signal)
      const valid = reply.ideas.filter(idea => isValidOutfit(idea.ids, styleCtx.inventory, { pin: styleCtx.pin, extras: prefs.extras, shoe: prefs.shoe, gender: fashion, modest }))
      if (controller.signal.aborted) return
      if (!valid.length) return show({ ...base, note: 'invalid_reply' })
      const ideas = mergeIdeas(styleCtx, valid), upgrade = reply.upgrade && upgradePool(styleCtx).includes(reply.upgrade.id) ? reply.upgrade : null
      show({ ...base, source: 'gemini', ideas, seen: [ideas[0].ids], upgrade: styleCtx.prefs.upgrade ? upgrade : null })
    } catch (error) {
      if (!controller.signal.aborted) show({ ...base, note: failureCode(error) })
    }
  }
  const nextIdea = (compare: string[] | null) => {
    if (!plan || plan.status !== 'ready') return
    const now = plan.ideas[plan.index].ids
    if (compare === null) teach(p => learn(p, 'regenerate', piecesOf({ ids: now, style: 0 })))
    if (plan.index + 1 < plan.ideas.length) return setPlan({ ...plan, index: plan.index + 1, seen: [...plan.seen, plan.ideas[plan.index + 1].ids], compare })
    const ids = nextLook(styleCtx, plan.seen, now)
    setPlan({ ...plan, source: 'local', note: null, ideas: [{ ids, by: 'local' }], index: 0, seen: [...plan.seen, ids], compare })
  }
  /** Shows one of the listed alternatives as the main result. */
  const chooseIdea = (ids: string[]) => setPlan(p => {
    if (!p) return p
    const at = p.ideas.findIndex(i => lookKey(i.ids) === lookKey(ids))
    return at >= 0 ? { ...p, index: at, compare: null } : { ...p, ideas: [...p.ideas, { ids, by: 'local' }], index: p.ideas.length, seen: [...p.seen, ids], compare: null }
  })
  const toggleCompare = () => { if (plan?.compare) setPlan({ ...plan, compare: null }); else if (plan) nextIdea(plan.ideas[plan.index].ids) }
  const dislike = (raw: OutfitInput) => { note('dislike', raw); toast(T('Noted. You will see fewer looks like this.', 'Baik. Gaya seperti ini akan dikurangkan.')) }
  const wear = (raw: OutfitInput) => { buzz('done'); note('wear', raw); toast(T('Added to your wear history.', 'Ditambah ke sejarah pemakaian.')) }

  /** Generated pictures are cached by model, garments and garment versions. */
  const renderKey = (raw: OutfitInput) => [`${fashion}${RENDERS}`, ...piecesOf(raw).map(g => `${g.id}@${g.version ?? 0}`).sort()].join('|')
  const showRender = (key: string, image: Blob) => setRenders(all => (all[key]?.url ? all : { ...all, [key]: { status: 'ready', url: URL.createObjectURL(image) } }))
  const findRender = async (raw: OutfitInput) => { const key = renderKey(raw), image = await db.getRender(key); if (image) showRender(key, image) }
  const tryOn = async (raw: OutfitInput) => {
    const key = renderKey(raw), pieces = piecesOf(raw)
    if (renders[key]?.status === 'loading' || renders[key]?.url) return
    const genders = pieces.map(genderOf)
    if (!genders.every(gender => isGenderCompatible({ gender }, fashion))) return setRenders(all => ({ ...all, [key]: { status: 'failed', note: 'bad_request' } }))
    setRenders(all => ({ ...all, [key]: { status: 'loading' } }))
    try {
      const pictures = await Promise.all(pieces.map(async (g, i) => ({ name: g.name.en.slice(0, 60), type: g.type, gender: genders[i] as Fashion | 'unisex', mimeType: 'image/jpeg' as const, data: await toBase64(await garmentPicture(g)) })))
      const reply = await requestTryOn({ model: fashion, pieces: pictures }, new AbortController().signal), image = fromBase64(reply.data, reply.mimeType)
      void db.putRender(key, image)
      setRenders(all => ({ ...all, [key]: { status: 'ready', url: URL.createObjectURL(image) } }))
    } catch (error) {
      setRenders(all => ({ ...all, [key]: { status: 'failed', note: failureCode(error) } }))
    }
  }

  const shopLocal = useMemo(() => shoppingIds(ctx).map(catalogShopItem), [ctx])
  const askShopping = async () => {
    clearShop()
    const controller = new AbortController()
    shopJob.current = controller
    setShop({ status: 'loading', items: [], note: null })
    try {
      const items = (await requestShopping({ ...wire(), options: shoppingIds(ctx) }, controller.signal)).items.filter(i => isGenderCompatible(i, fashion))
      if (controller.signal.aborted) return
      setShop(items.length ? { status: 'ready', items: items.map(i => ({ ...i, type: i.type as Category })), note: null } : { status: 'failed', items: [], note: 'invalid_reply' })
    } catch (error) {
      if (!controller.signal.aborted) setShop({ status: 'failed', items: [], note: failureCode(error) })
    }
  }

  const complete = (raw: OutfitInput) => completeOutfit(raw, everything, inventory)
  const savedMatch = (raw: OutfitInput) => looks.find(l => (raw.savedId ? l.id === raw.savedId : sameLook(l, raw)))
  const isSaved = (raw: OutfitInput) => (raw.library ? libraryBookmarks.includes(raw.library) : !!savedMatch(raw))
  const toggleSaved = (raw: OutfitInput) => {
    if (raw.library) {
      const id = raw.library, kept = isSaved(raw)
      if (!kept) buzz('done')
      note(kept ? 'unsave' : 'save', raw)
      return patchSettings({ libraryBookmarks: kept ? libraryBookmarks.filter(k => k !== id) : [id, ...libraryBookmarks] })
    }
    const existing = savedMatch(raw)
    if (!existing) buzz('done')
    note(existing ? 'unsave' : 'save', raw)
    if (existing) {
      setLooks(all => all.filter(l => l.id !== existing.id))
      if (raw.savedId) setViewer(null)
      return void persist(db.deleteLook(existing.id))
    }
    const o = complete(raw)
    const look: SavedLook = {
      id: newId(), createdAt: Date.now(), ids: o.ids, style: o.style, name: o.name, occasion: o.occasion, why: o.why, tip: o.tip, buy: o.buy, mine: true,
      snapshot: o.pieces.map(g => ({ id: g.id, name: g.name, type: g.type })), prefs: raw.plan ? raw.prefs ?? prefs : undefined, occasionId: raw.occasionId, directionId: raw.directionId,
    }
    setLooks(all => [look, ...all])
    void persist(db.putLook(look))
  }

  /** Fills the form from one detected garment and cuts it out when the photo shows several. */
  const fillFrom = async (source: Prepared, found: Detected[], chosen: number, rest: Partial<Draft> = {}) => {
    const item = found[chosen], labels = applyCorrections(profile, item.labels)
    const photo = found.length > 1 ? await cropPhoto(source, item.box, item.color).catch(() => source) : source
    setDraft(d => ({ ...d, ...rest, source, found, chosen, photo, name: item.name[lang], bilingual: item.name, type: item.type, color: item.color, tag: labels.audience ?? 0, labels, origin: 'gemini' }))
  }
  const pickDetected = (i: number) => (draft.source ? fillFrom(draft.source, draft.found, i) : undefined)
  /** Sends one photo to Gemini. Returns false when no clothing was found. */
  const analyzePhoto = async (photo: Prepared, signal: AbortSignal, fresh = false) => {
    const reply = await requestClassify({ mimeType: 'image/jpeg', data: await toBase64(photo.blob) }, signal, fresh)
    if (signal.aborted) return true
    if (!reply.items.length) return false
    const found = reply.items.map(readItem)
    if (found.length === 1) await fillFrom(photo, found, 0, { issue: reply.photoIssue, saved: [] })
    // Several items: the user chooses, so nothing is filled in yet.
    else setDraft(d => ({ ...d, source: photo, photo, found, chosen: -1, saved: [], issue: reply.photoIssue, labels: null, origin: 'gemini' }))
    return true
  }
  const addGarment = async () => {
    const name = draft.name.trim()
    if (!draft.photo || !name) return toast(T('Choose a photo and name your item.', 'Pilih gambar dan namakan item.'))
    const text = draft.bilingual && Object.values(draft.bilingual).includes(name) ? draft.bilingual : { en: name, ms: name }
    const record: db.GarmentRecord = { id: newId(), name: text, type: draft.type, color: draft.color, tag: draft.labels?.audience ?? draft.tag, photo: (draft.shown ?? draft.photo).blob, createdAt: Date.now(), ...(draft.shown ? { original: draft.photo.blob, view: draft.view } : {}), ...(draft.labels ? { labels: draft.labels } : {}) }
    // Without a chosen collection the name may decide. Otherwise the piece waits for a check.
    Object.assign(record, migrateGarment(record))
    const garment = db.toGarment(record, (draft.shown ?? draft.photo).url), unsure = genderOf(garment) === 'unknown', saved = [...draft.saved, draft.chosen], more = draft.found.length > 1 && saved.length < draft.found.length
    invalidate()
    if (draft.labels) teach(p => learnCorrections(p, draft.labels!))
    setRecords(all => [...all, record])
    setUploads(all => [...all, garment])
    patchSettings({ mine: true, pin: null })
    // Other garments from the same photo stay available to save next.
    if (more) setDraft(d => ({ ...d, photo: d.source, saved, chosen: -1, name: '', bilingual: null, labels: null, view: EMPTY_DRAFT.view, shown: null, cleaning: false }))
    else { setDraft(EMPTY_DRAFT); go(1) }
    // The piece stays usable for this visit even when the browser cannot store it.
    buzz('done')
    if (await persist(db.putGarment(record))) toast(unsure ? T('Added. Choose Male, Female or both before Pakai AI uses it.', 'Ditambah. Pilih Lelaki, Wanita atau kedua-duanya sebelum Pakai AI menggunakannya.') : T('Added to your wardrobe.', 'Ditambah ke almari anda.'))
  }
  const updateGarment = async (id: string, change: Pick<Garment, 'name' | 'type' | 'color' | 'tag'> & { labels?: Labels }, picture?: { base: Blob; view: PhotoView; shown: Shown | null }) => {
    const old = records.find(r => r.id === id)
    if (!old) return
    const { original: _original, view: _view, ...rest } = old
    const record: db.GarmentRecord = picture ? { ...rest, ...change, photo: (picture.shown?.blob ?? picture.base), ...(picture.shown ? { original: picture.base, view: picture.view } : {}), updatedAt: Date.now() } : { ...old, ...change, updatedAt: Date.now() }
    invalidate()
    if (change.labels) teach(p => learnCorrections(p, change.labels!, old.labels?.edited))
    setRecords(all => all.map(r => (r.id === id ? record : r)))
    setUploads(all => all.map(g => (g.id === id ? { ...db.toGarment(record, picture ? picture.shown?.url ?? URL.createObjectURL(picture.base) : g.photo!) } : g)))
    back()
    if (await persist(db.putGarment(record))) toast(T('Changes saved.', 'Perubahan disimpan.'))
  }
  /** The untouched photo of an upload, and how it is shown. */
  const pictureOf = (id: string) => { const r = records.find(x => x.id === id); return r ? { base: r.original ?? r.photo, view: r.view ?? { original: true, turns: 0 } } : null }
  /** Adds labels to a piece saved before labels existed, or refreshes them. The user's corrections are kept. */
  const relabel = async (id: string, signal: AbortSignal) => {
    const old = records.find(r => r.id === id)
    if (!old) return false
    const reply = await requestClassify({ mimeType: 'image/jpeg', data: await toBase64(old.photo) }, signal), item = reply.items[0] && readItem(reply.items[0])
    if (signal.aborted || !item) return false
    const fresh = applyCorrections(profile, item.labels), kept = Object.fromEntries((old.labels?.edited ?? []).filter(f => f !== 'color').flatMap(f => (f === 'modest' ? ['modest', 'sleeve', 'length'] : [f]).map(k => [k, old.labels![k as keyof Labels]])))
    // Name, slot and color stay as the user saved them.
    const labels: Labels = { ...fresh, ...kept, ...(item.type === old.type ? {} : { group: old.type, full: false }), edited: old.labels?.edited ?? [] }
    const record: db.GarmentRecord = { ...old, labels, tag: labels.audience ?? old.tag }
    invalidate()
    setRecords(all => all.map(r => (r.id === id ? record : r)))
    setUploads(all => all.map(g => (g.id === id ? db.toGarment(record, g.photo!) : g)))
    await persist(db.putGarment(record))
    return true
  }
  const removeGarment = async (id: string) => {
    const old = uploads.find(g => g.id === id)
    invalidate()
    setRecords(all => all.filter(r => r.id !== id))
    setUploads(all => all.filter(g => g.id !== id))
    if (pin === id) patchSettings({ pin: null })
    go(1)
    if (await persist(db.deleteGarment(id))) toast(T('Item removed.', 'Item dibuang.'))
    if (old?.photo) URL.revokeObjectURL(old.photo)
  }

  /** Saved outfits are never deleted. Those from the other collection appear when it is selected. */
  const saved = looks.map(savedToInput), shown = (l: OutfitInput) => suitsSelection(piecesOf(l), fashion)
  const marked = libraryBookmarks.flatMap((id): OutfitInput[] => [...library.looks, ...library.trends, ...PRESETS, ...SAMPLE_LOOKS, ...SAMPLE_TRENDS].filter(l => l.library === id).slice(0, 1))
  return {
    ready, online, lang, mine, pin: sourceCtx.pin, storageError, dismissStorageError: () => setStorageError(false), message, t, tx, toast, patchSettings,
    settings, fashion, setFashion, model, modest, setModest, closet, profile, teach, resetProfile: () => teach(() => EMPTY_PROFILE), dislike, wear, library: catalogue, renders, renderKey, findRender, tryOn, libraryState, readCatalogue, setOwned, chooseIdea, pickDetected, analyzePhoto, relabel,
    everything, inventory, uploads, looks, ctx, sourceCtx, styleCtx, styleFrom, setStyleFrom, prefs, setPrefs, setSource, setPin,
    view, stack, go, push, back, aiTab, setAiTab, plan, createOutfit, clearPlan, nextIdea, toggleCompare,
    shop, shopLocal, askShopping, clearShop, viewer, setViewer, holding, setHolding, draft, setDraft, addGarment, updateGarment, pictureOf, removeGarment,
    complete, isSaved, toggleSaved, stylePiece, styleLike, restyle,
    savedInputs: saved.filter(shown), bookmarked: marked.filter(shown), hiddenSaved: [...saved, ...marked].filter(l => !shown(l)).length,
  }
}
export type App = ReturnType<typeof useAppState>
const Context = createContext<App | null>(null)
export function AppProvider({ children }: { children: ReactNode }) {
  return <Context value={useAppState()}>{children}</Context>
}
export function useApp() {
  const app = useContext(Context)
  if (!app) throw new Error('useApp needs AppProvider')
  return app
}
