'use client'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { CATALOG } from '@/lib/data/catalog'
import { SOURCES, STYLES, TAGS } from '@/lib/i18n'
import type { Garment, Text } from '@/lib/types'
import { useApp } from './AppContext'

const PATHS = {
  home: 'M3 10 12 3l9 7v10H3z M9 20v-7h6v7',
  wardrobe: 'M4 3h16v17H4z M12 3v17 M9 11v2 M15 11v2 M6 20v2 M18 20v2',
  sparkle: 'M10 5Q11 13 18 14Q11 15 10 22Q9 15 2 14Q9 13 10 5Z M18 2v7 M14.5 5.5h7',
  camera: 'M3 7h5l2-3h4l2 3h5v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  hanger: 'M9 6a3 3 0 1 1 4 2.8Q12 9 12 11L2 18q-1 2 1 2h18q2 0 1-2l-10-7',
  shuffle: 'M4 4h7m-7 0v7M4 5a9 9 0 1 1-1 11',
}
export type IconName = keyof typeof PATHS
export const TAB_ICONS: IconName[] = ['home', 'wardrobe', 'sparkle', 'camera', 'bookmark']
export const Icon = ({ name }: { name: IconName }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
)
export const Sr = ({ children }: { children: ReactNode }) => <span className="sr">{children}</span>

/** Library cut-outs are shown whole and load only when they come near the screen. Uploads fill their frame. */
export function Photo({ g, label, large }: { g: Garment; label?: string; large?: boolean }) {
  const image = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }
  if (g.sample !== undefined && !g.deleted) {
    const more = g.sample >= 9, k = more ? g.sample - 9 : g.sample, n = more ? 4 : 3
    return <span {...image} className={'photo' + (more ? ' more' : '')} style={{ backgroundPosition: `${k % n * 100 / (n - 1)}% ${Math.floor(k / n) * 100 / (n - 1)}%` }} />
  }
  if (!g.photo || g.deleted) return <span {...image} className="photo blank"><Icon name="hanger" /></span>
  if ('thumb' in g) return <span {...image} className="photo cutout"><img src={large ? g.photo : g.thumb as string} alt="" loading="lazy" decoding="async" /></span>
  return <span {...image} className="photo" style={{ backgroundImage: `url(${g.photo})`, backgroundSize: 'cover', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }} />
}
export function ShopPhoto({ id, label }: { id: number | null; label?: string }) {
  const image = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }
  if (id === null) return <span {...image} className="photo blank"><Icon name="hanger" /></span>
  return <span {...image} className="photo product" style={{ backgroundPosition: `${id % 3 * 50}% ${Math.floor(id / 3) * 50}%` }} />
}
export const catalogName = (id: number) => CATALOG[id].name

export function Tiles({ items, dot = true }: { items: Garment[]; dot?: boolean }) {
  const { push, view, tx, pin, t } = useApp()
  return (
    <div className="tiles">
      {items.map(g => (
        <button key={g.id} type="button" disabled={g.deleted} onClick={() => push({ page: view.page, kind: 'garment', id: g.id })}>
          <Photo g={g} />{dot && <i className="dot" style={{ background: g.color }} />}{tx(g.name)}
          {pin === g.id && <small className="pinned">{t('Fixed', 'Tetap')}</small>}
        </button>
      ))}
    </div>
  )
}
export function Chips({ options, value, onChange, kind = 'chips', label }: { options: Text[]; value: number; onChange: (i: number) => void; kind?: 'chips' | 'switch'; label?: string }) {
  const { tx } = useApp()
  return (
    <div className={kind} role="group" aria-label={label}>
      {options.map((option, i) => <button key={option.en} type="button" className={value === i ? 'on' : ''} aria-pressed={value === i} onClick={() => onChange(i)}>{tx(option)}</button>)}
    </div>
  )
}
export const Strip = ({ colors }: { colors: string[] }) => <span className="strip">{colors.map((c, i) => <i key={i} style={{ background: c }} title={c} />)}</span>

export function SourceSwitch() {
  const { mine, setSource, t } = useApp()
  return <Chips kind="switch" label={t('Wardrobe source', 'Sumber almari')} options={SOURCES} value={mine ? 0 : 1} onChange={i => setSource(!i)} />
}
export function ModelSwitch() {
  const { model, setFashion, t } = useApp()
  const label = t('Show outfits for', 'Tunjuk gaya untuk')
  return <div className="row models"><b>{label}</b><Chips kind="switch" label={label} options={TAGS.slice(1)} value={model - 1} onChange={i => setFashion(i ? 'female' : 'male')} /></div>
}
export function BackLink({ label }: { label: string }) {
  const { back } = useApp()
  return <button type="button" className="link" onClick={back}>← {label}</button>
}
/** Says why the library is not on screen yet. */
export function LibraryNote({ state, retry }: { state: 'loading' | 'ready' | 'failed'; retry: () => void }) {
  const { t } = useApp()
  if (state === 'loading') return <div className="lookbox" role="status">{t('Loading the Outfit Library…', 'Memuatkan Koleksi Gaya…')}</div>
  if (state === 'ready') return <div className="lookbox">{t('Nothing in this category yet.', 'Belum ada item dalam kategori ini.')}</div>
  return <div className="lookbox" role="alert">{t('The Outfit Library could not load.', 'Koleksi Gaya tidak dapat dimuatkan.')}<button type="button" className="outline" onClick={retry}>{t('Try again', 'Cuba lagi')}</button></div>
}
export const ALL_STYLES = [{ en: 'All', ms: 'Semua' }, ...STYLES]

const railPositions = new Map<string, number>()
/** Horizontal list that keeps its place. It starts again at the first card after a switch between Male and Female. */
export function Rail(props: { id: string; className?: string; children: ReactNode }) {
  const { fashion } = useApp()
  return <RailList key={fashion} {...props} id={`${fashion} ${props.id}`} />
}
/** Maps a mouse wheel to sideways scrolling. */
function RailList({ id, className = '', children }: { id: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { if (ref.current) ref.current.scrollLeft = railPositions.get(id) ?? 0 }, [id])
  useEffect(() => {
    const rail = ref.current!
    const wheel = (e: WheelEvent) => {
      if (!e.deltaY || e.deltaX || e.ctrlKey) return
      if ((e.deltaY < 0 && rail.scrollLeft > 0) || (e.deltaY > 0 && rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 1)) { e.preventDefault(); rail.scrollLeft += e.deltaY }
    }
    rail.addEventListener('wheel', wheel, { passive: false })
    return () => rail.removeEventListener('wheel', wheel)
  }, [])
  return <div ref={ref} className={'rail ' + className} onScroll={e => railPositions.set(id, e.currentTarget.scrollLeft)}>{children}</div>
}
export const resetRail = (id: string) => { for (const fashion of ['male', 'female']) railPositions.delete(`${fashion} ${id}`) }
