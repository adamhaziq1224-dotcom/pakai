'use client'
import { useMemo, useRef, useState } from 'react'
import { SAMPLE_LOOKS, TRENDS } from '@/lib/data/looks'
import { CATALOG } from '@/lib/data/catalog'
import { CATEGORIES, SECTIONS, SOURCE_LABELS, STYLES } from '@/lib/i18n'
import { garmentStyles, ownLooks, prioritize, recipes, scoreLook, shoppingIds } from '@/lib/matching'
import type { OutfitInput, Text } from '@/lib/types'
import { useApp } from './AppContext'
import { BuyCard, LookCard, Scene } from './Outfits'
import { ALL_STYLES, BackLink, Chips, Icon, ModelSwitch, Photo, Rail, SourceSwitch, Sr, Tiles, resetRail } from './ui'

/** Choices that should survive leaving Home and coming back. */
const memory = { slide: 0, popular: 0, offset: 0, genre: 0 }

function Empty({ outfits }: { outfits: boolean }) {
  const { t, go } = useApp()
  return <div className="lookbox">{outfits ? t('Add a top, bottoms and shoes to get a complete look.', 'Tambah baju, bawahan dan kasut untuk padanan lengkap.') : t('No matching items.', 'Tiada padanan.')}<button type="button" className="outline" onClick={() => go(3)}>{t('Add clothes', 'Tambah pakaian')}</button></div>
}
function SectionHeading({ k }: { k: number }) {
  const { t, tx, push } = useApp()
  return <div className="row heading"><h2 className="h3">{tx(SECTIONS[k])}</h2><button type="button" className="link" aria-label={`${t('Find', 'Cari')} · ${tx(SECTIONS[k])}`} onClick={() => push({ page: 0, kind: 'browse', section: k })}>{t('Find →', 'Cari →')}</button></div>
}

/** Looks for the Outfit Library, best score first. The score already includes the fashion preference. Samples stand in until the catalogue loads. */
function useLibrary(): OutfitInput[] {
  const { library, everything, ctx } = useApp()
  return useMemo(() => { const byId = new Map(everything.map(g => [g.id, g])); const looks: OutfitInput[] = library.looks.length ? library.looks : SAMPLE_LOOKS; return looks.map(o => ({ o, s: scoreLook({ ...o, pieces: o.ids.flatMap(id => byId.get(id) ?? []) }, ctx).total })).sort((a, b) => b.s - a.s).map(x => x.o) }, [library, everything, ctx])
}
const lookId = (o: OutfitInput) => o.sample ?? o.ids.join()

function Carousel({ list }: { list: OutfitInput[] }) {
  const { complete, setViewer, go, t, tx } = useApp(), [slide, setSlide] = useState(memory.slide), start = useRef<{ x: number; y: number } | null>(null), swiped = useRef(false)
  if (!list.length) return <div className="hero lead"><button type="button" onClick={() => go(3)}>{t('Add clothes to get started →', 'Tambah pakaian →')}</button></div>
  const i = slide % list.length, o = complete(list[i]), show = (n: number) => { memory.slide = (n + list.length) % list.length; setSlide(memory.slide) }
  return (
    <section aria-label={t('Featured outfits', 'Gaya pilihan')}>
      <div className="spot" onPointerDown={e => { start.current = { x: e.clientX, y: e.clientY }; swiped.current = false }}
        onPointerUp={e => {
          if (!start.current) return
          const dx = e.clientX - start.current.x
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - start.current.y)) { swiped.current = true; show(i + (dx < 0 ? 1 : -1)) }
          start.current = null
        }}>
        <button type="button" className="featureLook" onClick={() => { if (!swiped.current) setViewer(list[i]); swiped.current = false }}>
          <Scene o={o} />
          <span className="label">
            <span><small>{t('Today’s featured outfit', 'Gaya pilihan hari ini')}</small><strong>{tx(o.name)}</strong><span className="muted">{tx(STYLES[o.style])}　·　{o.ids.length}{t(' wardrobe pieces', ' item almari')}</span></span>
            <span className="circle"><Icon name="arrow" /></span>
          </span>
        </button>
      </div>
      <div className="dots">{list.map((r, j) => <button key={j} type="button" className={i === j ? 'here' : ''} aria-current={i === j} onClick={() => show(j)}><i /><Sr>{r.name && tx(r.name)}</Sr></button>)}</div>
    </section>
  )
}

function Popular() {
  const { complete, ctx, t } = useApp(), [tab, setTab] = useState(memory.popular), trends = prioritize<OutfitInput>(TRENDS, ctx, o => complete(o).pieces)
  const have = trends.filter(o => !complete(o).missing.length), need = trends.filter(o => complete(o).missing.length), buys = shoppingIds(ctx).slice(0, 3)
  const labels: Text[] = [{ en: `You already have (${have.length})`, ms: `Sudah ada (${have.length})` }, { en: `To complete & buy (${need.length + buys.length})`, ms: `Perlu dibeli (${need.length + buys.length})` }]
  return (
    <>
      <SectionHeading k={2} />
      <div className="muted">{t('Curated looks inspired by TikTok and Instagram.', 'Gaya pilihan berinspirasi TikTok dan Instagram.')}</div>
      <Chips kind="switch" options={labels} value={tab} onChange={i => { memory.popular = i; resetRail('popular' + i); setTab(i) }} />
      <Rail key={tab} id={'popular' + tab}>
        {(tab ? need : have).map(o => <LookCard key={o.ids.join()} raw={o} />)}
        {!tab && !have.length && <Empty outfits />}
        {tab === 1 && buys.map((id, i) => <BuyCard key={id} id={id} position={i} />)}
      </Rail>
    </>
  )
}

function SampleRail() {
  const { t, push } = useApp(), looks = useLibrary(), [offset, setOffset] = useState(memory.offset), n = looks.length, from = offset % n
  const shuffle = () => { memory.offset = (from + 17) % n; resetRail('samples'); setOffset(memory.offset) }
  return (
    <>
      <div className="row heading"><h2 className="h3">{t('Outfit Library', 'Koleksi Gaya')}</h2>
        <div className="row"><button type="button" className="shuffle" onClick={shuffle}><Icon name="shuffle" /><Sr>{t('Shuffle', 'Rawak')}</Sr></button><button type="button" className="link" onClick={() => push({ page: 0, kind: 'samples' })}>{t(`See all ${n} →`, `Lihat semua ${n} →`)}</button></div>
      </div>
      <Rail key={offset} id="samples">{[...looks.slice(from), ...looks.slice(0, from)].slice(0, 24).map(o => <LookCard key={lookId(o)} raw={o} />)}</Rail>
    </>
  )
}

export function SamplesGrid() {
  const { t, view } = useApp(), looks = useLibrary(), [genre, setGenre] = useState(memory.genre)
  const rows = looks.filter(o => !genre || o.style === genre - 1)
  const options = ALL_STYLES.map((s, i) => { const n = i ? looks.filter(o => o.style === i - 1).length : looks.length; return { en: `${s.en} ${n}`, ms: `${s.ms} ${n}` } })
  return (
    <>
      <ModelSwitch /><BackLink label={view.page === 1 ? t('My wardrobe', 'Almari saya') : t('Home', 'Utama')} />
      <h2>{t('Outfit Library', 'Koleksi Gaya')} · {rows.length}</h2>
      <Chips options={options} value={genre} onChange={i => { memory.genre = i; setGenre(i) }} />
      <div className="sampleGrid">{rows.map(o => <LookCard key={lookId(o)} raw={o} />)}</div>
    </>
  )
}

export function Browse({ section }: { section: number }) {
  const { ctx, inventory, complete, mine, back, t, tx, lang } = useApp()
  const [facet, setFacet] = useState(-1), [sort, setSort] = useState(0), [open, setOpen] = useState(false)
  type Row = { key: string; name: string; styles: number[]; look?: OutfitInput; id?: string; buy?: number }
  const all: Row[] = section === 0 ? prioritize(inventory, ctx, g => [g]).map(g => ({ key: g.id, id: g.id, name: tx(g.name), styles: garmentStyles(g) }))
    : section === 3 ? shoppingIds(ctx).map(i => ({ key: 'c' + i, buy: i, name: tx(CATALOG[i].name), styles: CATALOG[i].styles }))
      : (section === 1 ? ownLooks(ctx) : prioritize<OutfitInput>(TRENDS, ctx, o => complete(o).pieces)).map(o => ({ key: tx(complete(o).name), look: o, name: tx(complete(o).name), styles: [o.style] }))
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
      <div className="muted totals" aria-live="polite">{count(rows.length)} · {section < 2 ? tx(SOURCE_LABELS[+mine]) : section === 2 ? t('Curated · TikTok & Instagram', 'Pilihan · TikTok & Instagram') : t('Shopping ideas', 'Idea membeli')}</div>
      {section < 2 && <SourceSwitch />}
      {!rows.length ? (all.length ? <button type="button" className="outline" onClick={() => setFacet(-1)}>{t('Show all styles', 'Semua gaya')}</button> : <Empty outfits={section === 1} />)
        : section === 0 ? <Tiles dot={false} items={rows.map(r => inventory.find(g => g.id === r.id)!)} />
          : <div className="sampleGrid">{rows.map((r, i) => (r.look ? <LookCard key={r.key} raw={r.look} /> : <BuyCard key={r.key} id={r.buy!} position={i} />))}</div>}
    </>
  )
}

export function HomePage({ openCategory }: { openCategory: (k: number) => void }) {
  const { ctx, mine, inventory, t, tx, push, go, setAiTab } = useApp(), list = recipes(ctx, mine)
  return (
    <>
      <Carousel list={list} />
      <div className="closetBox">
        <div className="row"><h2 className="h3">{t('My Wardrobe', 'Almari Saya')}</h2><button type="button" className="link" onClick={() => push({ page: 0, kind: 'browse', section: 0 })}>{inventory.length}{t(' items ›', ' item ›')}</button></div>
        <div className="row groups">
          {CATEGORIES.map((c, k) => {
            const pool = inventory.filter(g => g.type === k)
            return <button key={k} type="button" className="cat" onClick={() => (pool.length ? openCategory(k) : go(3))}>{pool.length ? <Photo g={pool[0]} /> : <span className="circle" aria-hidden="true">+</span>}{tx(c)}<br /><small>{pool.length}</small></button>
          })}
        </div>
        <p>{mine ? t('Suggestions use only your uploaded pieces.', 'Cadangan berdasarkan muat naik anda.') : t('Your sample wardrobe pairs soft knits and denim with tailored pieces for work and weekends.', 'Almari sampel anda memadankan rajutan dan denim untuk kerja dan hujung minggu.')}</p>
        <button type="button" className="styleNow" onClick={() => setAiTab(0)}><Icon name="sparkle" />{t('Style with Pakai AI', 'Gaya dengan Pakai AI')}</button>
      </div>
      <div className="row heading"><h2>{t('My Possible Outfits', 'Padanan Saya')}</h2><button type="button" className="link" onClick={() => push({ page: 0, kind: 'browse', section: 1 })}>{t('Explore →', 'Teroka →')}</button></div>
      <p>{t('Ready to wear with pieces you already have.', 'Sedia dipakai dengan pakaian yang ada.')}</p>
      <ModelSwitch />
      {list.length ? <Rail id="possible" className="possible">{list.map((o, i) => <LookCard key={i} raw={o} />)}</Rail> : <Empty outfits />}
      <Popular />
      <SampleRail />
      <SectionHeading k={3} />
      <p>{t('New pieces to pair with your wardrobe.', 'Item baharu untuk melengkapkan gaya anda.')}</p>
      <Rail id="shop">{shoppingIds(ctx).slice(0, 6).map((id, i) => <BuyCard key={id} id={id} position={i} />)}</Rail>
    </>
  )
}
