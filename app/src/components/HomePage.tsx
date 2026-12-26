'use client'
import { useMemo, useRef, useState } from 'react'
import { CATALOG } from '@/lib/data/catalog'
import { PRESETS } from '@/lib/data/presets'
import { CATEGORIES, SECTIONS, STYLES } from '@/lib/i18n'
import type { TrendLook } from '@/lib/data/library'
import { modelPhoto } from '@/lib/models'
import { usePull } from '@/lib/gestures'
import { genderOf, isGenderCompatible } from '@/lib/eligible'
import { calm, photoIn } from '@/lib/motion'
import { garmentStyles, ownLooks, prioritize, recipes, scoreLook, shoppingIds, type Ctx } from '@/lib/matching'
import type { Fashion, OutfitInput, Text } from '@/lib/types'
import { useApp } from './AppContext'
import { BuyCard, LookCard } from './Outfits'
import { ALL_STYLES, BackLink, Chips, Icon, LibraryNote, Photo, Rail, Sr, Tiles, resetRail } from './ui'

/** Choices that should survive leaving Home and coming back. */
const memory = { popular: -1, offset: 0, genre: 0, samples: false }

function Empty({ outfits }: { outfits: boolean }) {
  const { t, go, setSource } = useApp()
  return <div className="lookbox">{outfits ? t('Add a top, bottoms and shoes to get a complete look.', 'Tambah baju, bawahan dan kasut untuk padanan lengkap.') : t('No matching items.', 'Tiada padanan.')}<button type="button" className="outline" onClick={() => go(3)}>{t('Add clothes', 'Tambah pakaian')}</button>{outfits && <button type="button" className="outline" onClick={() => { setSource(false); go(1) }}>{t('Pick what I own from the library', 'Pilih yang saya miliki daripada koleksi')}</button>}</div>
}
function SectionHeading({ k }: { k: number }) {
  const { t, tx, push } = useApp()
  return <div className="row heading"><h2 className="h3">{tx(SECTIONS[k])}</h2><button type="button" className="link" aria-label={`${t('Find', 'Cari')} · ${tx(SECTIONS[k])}`} onClick={() => push({ page: 0, kind: 'browse', section: k })}>{t('Find →', 'Cari →')}</button></div>
}

/** Looks for the Outfit Library: those with a photo of the model in these exact clothes first, then the best score. The score already includes the fashion preference. */
export function useLibrary(): OutfitInput[] {
  const { library, everything, ctx, fashion } = useApp()
  return useMemo(() => { const byId = new Map(everything.map(g => [g.id, g])); return library.looks.map(o => ({ o, s: scoreLook({ ...o, pieces: o.ids.flatMap(id => byId.get(id) ?? []) }, ctx).total + (modelPhoto(o, fashion) ? 100 : 0) })).sort((a, b) => b.s - a.s).map(x => x.o) }, [library, everything, ctx, fashion])
}
/** Trend looks for the selected collection, by taste. */
function useTrends(): TrendLook[] {
  const { library, everything, ctx } = useApp()
  return useMemo(() => { const byId = new Map(everything.map(g => [g.id, g])); return prioritize(library.trends, ctx, o => o.ids.flatMap(id => byId.get(id) ?? [])) }, [library, everything, ctx])
}

/** My sample: the clothes of the Outfit Library take the place of the wardrobe on Home. Nothing becomes the user's own. */
function useSamples(on: boolean): Ctx {
  const { ctx, library } = useApp()
  return useMemo(() => (on ? { ...ctx, prefs: { ...ctx.prefs, upgrade: 0 }, inventory: library.garments, pin: null } : ctx), [on, ctx, library])
}

/** The Home photo of the selected model. A tap opens the preset outfit with the clothes in the photo. */
const BANNERS: Record<Fashion, { photo: string; look: string }> = { male: { photo: '/models/male-banner.webp', look: 'preset-polo-denim' }, female: { photo: '/models/female-banner.webp', look: 'preset-off-duty' } }
function Banner() {
  const { fashion, library, setViewer, t, tx } = useApp(), { photo, look } = BANNERS[fashion], o = PRESETS.find(l => l.library === look)!, ready = library.looks.some(l => l.library === look)
  return (
    <button type="button" className="banner" disabled={!ready} onClick={() => setViewer(o)}>
      <img key={photo} ref={photoIn} src={photo} alt="" draggable={false} />
      <span className="bannerCard">
        <span><small>{t('Today’s outfit', 'Gaya hari ini')}</small><strong>{tx(o.name)}</strong><span className="muted">{tx(STYLES[o.style])} · {o.ids.length}{t(' pieces', ' item')}</span></span>
        <span className="circle" aria-hidden="true"><Icon name="arrow" /></span>
      </span>
    </button>
  )
}

function Popular({ from, samples }: { from: Ctx; samples: boolean }) {
  const { complete, ctx, libraryState, readCatalogue, t } = useApp(), [chosen, setChosen] = useState(memory.popular), trends = useTrends()
  const has = new Set(from.inventory.map(g => g.id)), ready = (o: TrendLook) => (samples ? o.ids.every(id => has.has(id)) : !complete(o).missing.length)
  const have = trends.filter(ready), need = trends.filter(o => !ready(o)), buys = shoppingIds(ctx).slice(0, 3)
  // One look per trend here. Find shows them all.
  const once = (all: TrendLook[]) => all.filter((o, i) => all.findIndex(x => x.trendId === o.trendId) === i), tab = chosen < 0 ? +!have.length : chosen
  const labels: Text[] = [samples ? { en: `From my sample (${have.length})`, ms: `Daripada contoh (${have.length})` } : { en: `You already have (${have.length})`, ms: `Sudah ada (${have.length})` }, { en: `To complete (${need.length})`, ms: `Untuk dilengkapkan (${need.length})` }]
  return (
    <>
      <SectionHeading k={2} />
      <div className="muted">{t('PAKAI recreations of trends from TikTok and Instagram.', 'Versi PAKAI bagi trend TikTok dan Instagram.')}</div>
      {!trends.length ? <LibraryNote state={libraryState} retry={readCatalogue} /> : (
        <>
          <Chips kind="switch" options={labels} value={tab} onChange={i => { memory.popular = i; resetRail('popular' + i); setChosen(i) }} />
          {!tab && !have.length ? <Empty outfits /> : (
            <Rail key={tab} id={'popular' + tab}>
              {(tab ? once(need) : samples ? once(have) : have).map(o => <LookCard key={o.library} raw={o} />)}
              {tab === 1 && buys.map((id, i) => <BuyCard key={id} id={id} position={i} />)}
            </Rail>
          )}
        </>
      )}
    </>
  )
}

function LibraryRail() {
  const { libraryState, readCatalogue, t, push } = useApp(), looks = useLibrary(), [offset, setOffset] = useState(memory.offset), n = looks.length, from = n ? offset % n : 0
  const shuffle = () => { memory.offset = (from + 17) % n; resetRail('samples'); setOffset(memory.offset) }
  // Pulling Home down does the same, then glides to the row so the new outfits are seen.
  const title = useRef<HTMLDivElement>(null)
  usePull(n ? () => { shuffle(); setTimeout(() => title.current?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }), calm() ? 0 : 350) } : null)
  return (
    <>
      <div ref={title} className="row heading"><h2 className="h3">{t('Outfit Library', 'Koleksi Gaya')}</h2>
        {n > 0 && <div className="row"><button type="button" className="shuffle" onClick={shuffle}><Icon name="shuffle" /><Sr>{t('Shuffle', 'Rawak')}</Sr></button><button type="button" className="link" onClick={() => push({ page: 0, kind: 'samples' })}>{t(`See all ${n} →`, `Lihat semua ${n} →`)}</button></div>}
      </div>
      {n ? <Rail key={offset} id="samples">{[...looks.slice(from), ...looks.slice(0, from)].slice(0, 24).map(o => <LookCard key={o.library} raw={o} />)}</Rail> : <LibraryNote state={libraryState} retry={readCatalogue} />}
    </>
  )
}

export function SamplesGrid() {
  const { t, view, libraryState, readCatalogue } = useApp(), looks = useLibrary(), [genre, setGenre] = useState(memory.genre)
  const rows = looks.filter(o => !genre || o.style === genre - 1)
  const options = ALL_STYLES.map((s, i) => { const n = i ? looks.filter(o => o.style === i - 1).length : looks.length; return { en: `${s.en} ${n}`, ms: `${s.ms} ${n}` } })
  return (
    <>
      <BackLink label={view.page === 1 ? t('My wardrobe', 'Almari saya') : view.page === 4 ? t('Saved', 'Disimpan') : t('Home', 'Utama')} />
      <h2>{t('Outfit Library', 'Koleksi Gaya')} · {rows.length}</h2>
      <Chips options={options} value={genre} onChange={i => { memory.genre = i; setGenre(i) }} />
      {rows.length ? <div className="sampleGrid">{rows.map(o => <LookCard key={o.library} raw={o} />)}</div> : <LibraryNote state={libraryState} retry={readCatalogue} />}
    </>
  )
}

export function Browse({ section }: { section: number }) {
  const { ctx, closet: inventory, complete, back, t, tx, lang } = useApp(), trends = useTrends(), from = useSamples(section === 1 && memory.samples)
  const [facet, setFacet] = useState(-1), [sort, setSort] = useState(0), [open, setOpen] = useState(false)
  type Row = { key: string; name: string; styles: number[]; look?: OutfitInput; id?: string; buy?: number }
  const all: Row[] = section === 0 ? prioritize(inventory, ctx, g => [g]).map(g => ({ key: g.id, id: g.id, name: tx(g.name), styles: garmentStyles(g) }))
    : section === 3 ? shoppingIds(ctx).map(i => ({ key: 'c' + i, buy: i, name: tx(CATALOG[i].name), styles: CATALOG[i].styles }))
      : (section === 1 ? ownLooks(from) : trends as OutfitInput[]).map(o => ({ key: o.library ?? tx(complete(o).name), look: o, name: tx(complete(o).name), styles: [o.style] }))
  const match = (r: Row, k: number) => k < 0 || r.styles.includes(k), rows = all.filter(r => match(r, facet))
  if (sort) rows.sort((a, b) => (sort === 1 ? 1 : -1) * a.name.localeCompare(b.name, lang))
  const count = (n: number) => n + (section === 0 || section === 3 ? t(' items', ' item') : t(' outfits', ' gaya'))
  return (
    <>
      <div className="findHero hero"><button type="button" className="backshop" onClick={back}>← {t('Home', 'Utama')}</button><h2>{tx(SECTIONS[section])}</h2>{count(all.length)}</div>
      <div className="row findTools">
        <Rail id={'facets' + section} className="pills">
          {ALL_STYLES.map((s, i) => <button key={s.en} type="button" aria-pressed={facet === i - 1} className={facet === i - 1 ? 'on' : ''} onClick={() => setFacet(i - 1)}>{tx(s)} <b>{all.filter(r => match(r, i - 1)).length}</b></button>)}
        </Rail>
        <button type="button" aria-expanded={open} className={'sorter' + (sort || open ? ' on' : '')} onClick={() => setOpen(!open)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M2 7h5m4 0h11M2 17h11m4 0h5" /><circle cx="9" cy="7" r="2" /><circle cx="15" cy="17" r="2" /></svg><Sr>{t('Sort', 'Susun')}</Sr>
        </button>
      </div>
      {open && <Chips kind="switch" options={[{ en: 'Suggested', ms: 'Cadangan' }, { en: 'A–Z', ms: 'A–Z' }, { en: 'Z–A', ms: 'Z–A' }]} value={sort} onChange={i => { setSort(i); setOpen(false) }} />}
      <div className="muted totals" aria-live="polite">{count(rows.length)} · {section < 2 ? (from !== ctx ? t('My sample', 'Contoh saya') : t('My wardrobe', 'Almari saya')) : section === 2 ? t('PAKAI recreations · TikTok & Instagram', 'Versi PAKAI · TikTok & Instagram') : t('Shopping ideas', 'Idea membeli')}</div>
      {!rows.length ? (all.length ? <button type="button" className="outline" onClick={() => setFacet(-1)}>{t('Show all styles', 'Semua gaya')}</button> : <Empty outfits={section === 1} />)
        : section === 0 ? <Tiles dot={false} items={rows.map(r => inventory.find(g => g.id === r.id)!)} />
          : <div className="sampleGrid">{rows.map((r, i) => (r.look ? <LookCard key={r.key} raw={r.look} /> : <BuyCard key={r.key} id={r.buy!} position={i} />))}</div>}
    </>
  )
}

const CLOSETS: Text[] = [{ en: 'My wardrobe', ms: 'Almari saya' }, { en: 'My sample', ms: 'Contoh saya' }]
/** The first card of Home: the user's own clothes, or the sample clothes of the Outfit Library. It opens on the user's own. */
function Closet({ openCategory, samples, setSamples }: { openCategory: (k: number, mine: boolean) => void; samples: boolean; setSamples: (on: boolean) => void }) {
  const { ctx, closet, library, fashion, libraryState, readCatalogue, setStyleFrom, setAiTab, push, go, t, tx } = useApp()
  // The same clothes in the same order as the Wardrobe page, so a circle shows the first piece behind it.
  const clothes = useMemo(() => prioritize(library.garments.filter(g => isGenderCompatible({ gender: genderOf(g) }, fashion)), ctx, g => [g]), [library, fashion, ctx])
  const items = samples ? clothes : closet
  return (
    <div className="closetBox">
      <div className="row"><h2 className="h3">{samples ? t('My Sample', 'Contoh Saya') : t('My Wardrobe', 'Almari Saya')}</h2><button type="button" className="link" onClick={() => (samples ? openCategory(-1, false) : push({ page: 0, kind: 'browse', section: 0 }))}>{items.length}{t(' items ›', ' item ›')}</button></div>
      <Chips kind="switch" label={t('Clothes shown', 'Pakaian dipaparkan')} options={CLOSETS} value={+samples} onChange={i => setSamples(!!i)} />
      {samples && !items.length ? <LibraryNote state={libraryState} retry={readCatalogue} /> : (
        <div className="row groups">
          {CATEGORIES.map((c, k) => {
            const pool = items.filter(g => g.type === k)
            return <button key={k} type="button" className="cat" onClick={() => (samples || pool.length ? openCategory(k, !samples) : go(3))}>{pool.length ? <Photo g={pool[0]} /> : <span className="circle" aria-hidden="true">{samples ? <Icon name="hanger" /> : '+'}</span>}{tx(c)}<br /><small>{pool.length}</small></button>
          })}
        </div>
      )}
      <p>{samples ? t('Sample clothes to try. They are not in your wardrobe.', 'Contoh pakaian untuk dicuba. Ia tiada dalam almari anda.') : closet.length ? t('Suggestions use only clothes you own.', 'Cadangan hanya daripada pakaian yang anda miliki.') : t('Start with a photo of your clothes.', 'Mulakan dengan foto pakaian anda.')}</p>
      <button type="button" className="styleNow" onClick={() => { setStyleFrom(samples ? 'library' : 'wardrobe'); setAiTab(0) }}><Icon name="sparkle" />{t('Style with Pakai AI', 'Gaya dengan Pakai AI')}</button>
    </div>
  )
}

export function HomePage({ openCategory }: { openCategory: (k: number, mine: boolean) => void }) {
  const { ctx, libraryState, readCatalogue, t, push } = useApp(), [samples, setSamples] = useState(memory.samples), from = useSamples(samples), list = recipes(from)
  const choose = (on: boolean) => { if (on === samples) return; memory.samples = on; memory.popular = -1; for (const id of ['possible', 'popular0', 'popular1']) resetRail(id); setSamples(on) }
  return (
    <>
      <Banner />
      <Closet openCategory={openCategory} samples={samples} setSamples={choose} />
      <div className="row heading"><h2>{t('My Possible Outfits', 'Padanan Saya')}</h2><button type="button" className="link" onClick={() => push({ page: 0, kind: 'browse', section: 1 })}>{t('Explore →', 'Teroka →')}</button></div>
      <p>{samples ? t('Outfits made from the sample clothes.', 'Gaya daripada contoh pakaian.') : t('Ready to wear with pieces you already have.', 'Sedia dipakai dengan pakaian yang ada.')}</p>
      {list.length ? <Rail key={+samples} id="possible" className="possible">{list.map((o, i) => <LookCard key={i} raw={o} />)}</Rail> : samples ? <LibraryNote state={libraryState} retry={readCatalogue} /> : <Empty outfits />}
      <Popular key={'popular' + samples} from={from} samples={samples} />
      <LibraryRail />
      <SectionHeading k={3} />
      <p>{t('New pieces to pair with your wardrobe.', 'Item baharu untuk melengkapkan gaya anda.')}</p>
      {libraryState === 'loading' && !list.length ? <LibraryNote state={libraryState} retry={readCatalogue} /> : <Rail id="shop">{shoppingIds(ctx).slice(0, 6).map((id, i) => <BuyCard key={id} id={id} position={i} />)}</Rail>}
      <button type="button" className="link creditsLink" onClick={() => push({ page: 0, kind: 'credits' })}>{t('Photo credits and licenses', 'Kredit foto dan lesen')}</button>
    </>
  )
}
