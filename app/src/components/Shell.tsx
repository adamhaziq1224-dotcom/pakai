'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AI_TABS, TABS } from '@/lib/i18n'
import { PULL, drag, pullAction, springBack } from '@/lib/gestures'
import { buzz, edge } from '@/lib/haptics'
import { arrive, calm, type Place } from '@/lib/motion'
import { AppProvider, useApp, type View } from './AppContext'
import { CreditsPage } from './CreditsPage'
import { Dashboard } from './Dashboard'
import { DetailSheet, HoldMenu } from './Outfits'
import { Browse, HomePage, SamplesGrid } from './HomePage'
import { PakaiPage } from './PakaiPage'
import { ProfilePage } from './ProfilePage'
import { SavedPage } from './SavedPage'
import { ShoppingPage } from './ShoppingPage'
import { Chips, Icon, TAB_ICONS } from './ui'
import { EditGarment, UploadPage } from './UploadPage'
import { GarmentView, WardrobePage } from './WardrobePage'

const SIZES = [[340, 712], [382, 806], [422, 866]]
const viewKey = (v: View, depth: number) => [depth, v.page, v.kind, 'section' in v ? v.section : 'id' in v ? v.id : 'item' in v ? v.item.name.en : ''].join('|')

function PreviewControls({ size, setSize }: { size: number; setSize: (i: number) => void }) {
  const { t, view, aiTab, setAiTab, lang, patchSettings } = useApp()
  return (
    <aside>
      <h1>PAKAI</h1><p>{t('Style what you own. Try a new palette or find a missing piece.', 'Gayakan pakaian anda. Cuba palet baharu atau cari item yang tiada.')}</p>
      <h3 className="field">{t('Try Pakai AI', 'Cuba Pakai AI')}</h3><Chips kind="switch" options={AI_TABS} value={view.page === 2 ? aiTab : -1} onChange={setAiTab} />
      <h3 className="field">{t('Language', 'Bahasa')}</h3><Chips kind="switch" options={[{ en: 'English', ms: 'English' }, { en: 'Bahasa Melayu', ms: 'Bahasa Melayu' }]} value={lang === 'ms' ? 1 : 0} onChange={i => patchSettings({ lang: i ? 'ms' : 'en' })} />
      <h3 className="field">{t('Phone size', 'Saiz telefon')}</h3><Chips kind="switch" options={[{ en: 'Small', ms: 'Kecil' }, { en: 'Normal', ms: 'Biasa' }, { en: 'Large', ms: 'Besar' }]} value={size} onChange={setSize} />
    </aside>
  )
}
/** Keeps the last value for the 0.2 s that a sheet needs to slide away. */
function useLinger<T>(value: T | null) {
  const [last, setLast] = useState(value)
  if (value && value !== last) setLast(value)
  useEffect(() => { if (value || !last) return; const timer = setTimeout(() => setLast(null), 200); return () => clearTimeout(timer) }, [value, last])
  return last
}
/** The opening screen: the logo and the maker's name for 2 seconds, then a short fade. It is part of the first picture the page draws. */
function Opening() {
  const [step, setStep] = useState<'shown' | 'leaving' | 'gone'>('shown')
  useEffect(() => {
    const drawn = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? performance.now(), left = Math.max(0, 2000 - (performance.now() - drawn))
    const leave = setTimeout(() => setStep('leaving'), left), end = setTimeout(() => setStep('gone'), left + 300)
    return () => { clearTimeout(leave); clearTimeout(end) }
  }, [])
  if (step === 'gone') return null
  return <div className={'opening' + (step === 'leaving' ? ' leaving' : '')}><b><Icon name="hanger" />P<em>A</em>KAI</b><span>By Adam Haziq</span></div>
}
function Screen({ preview }: { preview: boolean }) {
  const app = useApp(), { view, stack, ready, lang, viewer, holding, message, storageError, t, tx, go, push, plan, aiTab } = app
  const [size, setSize] = useState(1), [filter, setFilter] = useState(-1), [dashboard, setDashboard] = useState<'open' | 'closing' | null>(null), covered = !!viewer || !!holding || dashboard === 'open'
  const logo = useRef<HTMLButtonElement>(null)
  // The header cannot take focus until the dashboard is gone.
  const closeDashboard = () => { setDashboard('closing'); requestAnimationFrame(() => logo.current?.focus({ preventScroll: true })) }
  // The menu stays for its short closing slide.
  useEffect(() => { if (dashboard !== 'closing') return; const timer = setTimeout(() => setDashboard(null), 200); return () => clearTimeout(timer) }, [dashboard])
  // The outfit details and the menu of a held card also stay for a short closing slide.
  const sheet = useLinger(viewer), menu = useLinger(holding)
  const header = useRef<HTMLElement>(null), main = useRef<HTMLElement>(null), positions = useRef(new Map<string, number>())
  // A form and its result are separate screens, so each starts at the top.
  const key = viewKey(view, stack.length) + (view.page === 2 && view.kind === 'root' ? `|${aiTab}|${plan ? plan.status : 'form'}` : ''), current = useRef(key)
  const place: Place = { page: view.page, depth: stack.length, part: aiTab }, last = useRef(place)
  /** Set on the element itself, so scrolling never draws the page again. */
  const shrink = () => {
    const top = main.current?.scrollTop ?? 0
    header.current?.toggleAttribute('data-small', top > 44)
    main.current?.toggleAttribute('data-pull', top <= 0 && !!pullAction.current)
  }
  // Pages say what a pull does while they are drawn, so this runs after every draw.
  useLayoutEffect(shrink)
  const mark = useRef<HTMLElement>(null)
  useEffect(() => {
    const limit = edge(), element = main.current!, sign = mark.current!, show = (y: number) => { sign.style.opacity = String(Math.min(1, y / PULL.go)); sign.style.rotate = `${Math.min(1, y / PULL.go) * 180}deg`; sign.toggleAttribute('data-go', y > PULL.go); limit(y > PULL.go) }
    return drag(element, {
      axis: 'y', sign: () => 1, allow: () => element.scrollTop <= 0 && !!pullAction.current,
      move: by => { const y = Math.min(by * PULL.follow, 120); element.style.translate = `0 ${y}px`; show(y) },
      end: by => {
        const go = by * PULL.follow > PULL.go
        springBack(element)
        if (go && !calm()) sign.animate([{ rotate: '180deg', opacity: 1 }, { rotate: '540deg', opacity: 0 }], { duration: 500, easing: 'ease-out' })
        show(0)
        if (go) pullAction.current?.()
      },
    })
  }, [])
  useLayoutEffect(() => {
    if (main.current && current.current !== key) arrive(main.current, last.current, place)
    current.current = key
    last.current = place
    if (main.current) { main.current.scrollTop = positions.current.get(key) ?? 0; shrink() }
  }, [key, ready]) // eslint-disable-line react-hooks/exhaustive-deps
  const open = (page: number) => { positions.current.clear(); if (page === 1) setFilter(-1); go(page) }
  /** Tapping the open tab glides back to the top and keeps the page as it is. A second tap starts the tab afresh. */
  const tapTab = (i: number) => {
    const here = view.page === i && view.kind === 'root' && main.current && main.current.scrollTop > 4
    if (view.page !== i) buzz('tap')
    if (!here) return open(i)
    main.current!.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  const page = view.kind === 'browse' ? <Browse key={view.section} section={view.section} /> : view.kind === 'samples' ? <SamplesGrid /> : view.kind === 'profile' ? <ProfilePage /> : view.kind === 'credits' ? <CreditsPage />
    : view.kind === 'garment' ? <GarmentView key={view.id} id={view.id} removing={view.removing} /> : view.kind === 'edit' ? <EditGarment key={view.id} id={view.id} /> : view.kind === 'product' ? <ShoppingPage item={view.item} />
      : [<HomePage key="0" openCategory={(k, mine) => { setFilter(k); app.setSource(mine); push({ page: 1, kind: 'root' }) }} />, <WardrobePage key="1" filter={filter} setFilter={setFilter} />, <PakaiPage key="2" />, <UploadPage key="3" />, <SavedPage key="4" />][view.page]
  return (
    <div className="stage">
      {preview && <PreviewControls size={size} setSize={setSize} />}
      <div className="phone" style={preview ? { width: `min(100%,${SIZES[size][0]}px)`, height: SIZES[size][1] } : undefined}>
        {preview && <div className="status row" aria-hidden="true"><span>9:41</span><span>▂▄▆█　▰</span></div>}
        <header ref={header} className="row" inert={covered}>
          <button ref={logo} type="button" className="logo" aria-haspopup="dialog" aria-label={t('PAKAI. Open my dashboard', 'PAKAI. Buka papan pemuka saya')} disabled={!ready} onClick={() => setDashboard('open')}><b><Icon name="hanger" />P<em>A</em>KAI</b></button><span>{t('Your closet, your style', 'Almari anda, gaya anda')}</span>
          <button type="button" className="langButton" aria-label={t('Language: English. Switch to Bahasa Melayu', 'Bahasa: Melayu. Tukar kepada English')} onClick={() => app.patchSettings({ lang: lang === 'ms' ? 'en' : 'ms' })}>{lang === 'ms' ? 'BM' : 'EN'}</button>
        </header>
        <i ref={mark} className="pullMark" aria-hidden="true"><Icon name="hanger" /></i>
        <main ref={main} inert={covered} onScroll={e => { positions.current.set(current.current, e.currentTarget.scrollTop); shrink() }}>
          {storageError && <div className="notice row" role="alert"><span>{t('Storage unavailable or full. Changes last this session only.', 'Storan penuh atau tidak tersedia. Perubahan untuk sesi ini sahaja.')}</span><button type="button" aria-label={t('Dismiss', 'Tutup')} onClick={app.dismissStorageError}>×</button></div>}
          {ready && page}
        </main>
        <nav inert={covered} aria-label={t('Main', 'Utama')}><i className="dockPill" aria-hidden="true" style={{ clipPath: `inset(0 ${80 - view.page * 20}% 0 ${view.page * 20}% round 22px)` }} />{TABS.map((tab, i) => <button key={i} type="button" className={i === view.page ? 'active' : ''} aria-current={i === view.page ? 'page' : undefined} onClick={() => tapTab(i)}><Icon name={TAB_ICONS[i]} />{tx(tab)}</button>)}</nav>
        {sheet && <DetailSheet raw={sheet} closing={!viewer} />}
        {menu && <HoldMenu raw={menu} closing={!holding} />}
        {dashboard && <Dashboard closing={dashboard === 'closing'} close={closeDashboard} openTab={open} />}
        <Opening />
        <div role="status" className="toast" hidden={!message}>{message && tx(message)}</div>
      </div>
    </div>
  )
}
export function Shell({ preview }: { preview: boolean }) {
  return <AppProvider><div id="pakai" className={preview ? 'preview' : 'live'}><Screen preview={preview} /></div></AppProvider>
}
