'use client'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { TRENDS } from '@/lib/data/looks'
import { ownLooks } from '@/lib/matching'
import type { Tag } from '@/lib/types'
import { useApp } from '@/components/AppContext'
import { Chips, Icon, Sr, type IconName } from '@/components/ui'

/** 1 male, 2 female, 0 unisex. */
const ORDER: Tag[] = [1, 2, 0], NAMES = [{ en: 'Male', ms: 'Lelaki' }, { en: 'Female', ms: 'Wanita' }, { en: 'Unisex', ms: 'Uniseks' }]

const PATHS = {
  gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z M19 12l2-1.500-2-3.500-2.400 1-1.700-1L14.500 4h-5l-.4 3-1.700 1L5 7 3 10.500 5 12l-2 1.500L5 17l2.400-1 1.700 1 .4 3h5l.4-3 1.700-1 2.400 1 2-3.500z',
  book: 'M12 6v14 M12 6C10 4.500 7 4 3 4v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2z',
  worn: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M8 12.500l3 3 5-6', chevron: 'M9 5l7 7-7 7', back: 'M19 12H5 M11 6l-6 6 6 6', close: 'M6 6l12 12 M18 6L6 18',
}
const Glyph = ({ name }: { name: keyof typeof PATHS }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>

function Stat({ icon, value, label, onClick }: { icon: IconName | 'worn'; value: number | string; label: string; onClick: () => void }) {
  return <button type="button" className="stat" onClick={onClick}>{icon === 'worn' ? <Glyph name="worn" /> : <Icon name={icon} />}<b>{value}</b><span>{label}</span></button>
}
function Line({ badge, title, note, onClick }: { badge: ReactNode; title: string; note: string; onClick: () => void }) {
  return <button type="button" className="dashLine" onClick={onClick}><span className="badge">{badge}</span><span><b>{title}</b><small>{note}</small></span><Glyph name="chevron" /></button>
}

function Settings() {
  const { preference, setPreference, patchSettings, lang, t } = useApp(), i = ORDER.indexOf(preference), sex = t('Sex', 'Jantina'), language = t('Language', 'Bahasa')
  const notes = [t('Outfits show the male model and suitable accessories.', 'Gaya ditunjukkan pada model lelaki dengan aksesori yang sesuai.'), t('Outfits show the female model and suitable accessories.', 'Gaya ditunjukkan pada model wanita dengan aksesori yang sesuai.'), t('Accessories for everyone can appear.', 'Semua jenis aksesori boleh dipaparkan.')]
  return (
    <>
      <div className="setting"><h3>{sex}</h3><p>{t('Pakai AI uses this when it creates your outfits.', 'Pakai AI menggunakan pilihan ini semasa mencipta gaya anda.')}</p>
        <Chips label={sex} options={NAMES} value={i} onChange={n => setPreference(ORDER[n])} />
        <p className="settingNote" aria-live="polite">{notes[i]}</p>
      </div>
      <div className="setting"><h3>{language}</h3><Chips kind="switch" label={language} options={[{ en: 'English', ms: 'English' }, { en: 'Bahasa Melayu', ms: 'Bahasa Melayu' }]} value={lang === 'ms' ? 1 : 0} onChange={n => patchSettings({ lang: n ? 'ms' : 'en' })} /></div>
    </>
  )
}

const FOCUSABLE = 'button:not(:disabled), a[href], input, select'
/** Opened from the PAKAI logo: a summary of the wardrobe, shortcuts and settings. */
export function Dashboard({ close, openTab }: { close: () => void; openTab: (page: number) => void }) {
  const { ctx, inventory, savedInputs, bookmarks, preference, complete, setAiTab, push, t, tx } = useApp(), [settings, setSettings] = useState(false)
  const panel = useRef<HTMLDivElement>(null), looks = useMemo(() => ownLooks(ctx).length, [ctx]), name = tx(NAMES[ORDER.indexOf(preference)]), trends = TRENDS.filter(o => !complete(o).missing.length).length
  // Each view starts with its own close or back button.
  useEffect(() => { panel.current?.querySelector<HTMLElement>('.dashTop button')?.focus({ preventScroll: true }) }, [settings])
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); return settings ? setSettings(false) : close() }
    if (e.key !== 'Tab') return
    const all = [...panel.current!.querySelectorAll<HTMLElement>(FOCUSABLE)], edge = e.shiftKey ? all[0] : all[all.length - 1]
    if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus() }
  }
  const visit = (page: number, then?: () => void) => { close(); openTab(page); then?.() }
  return (
    <>
      <div className="veil dashVeil" onClick={close} />
      <div ref={panel} className="dashboard" role="dialog" aria-modal="true" aria-label={settings ? t('Settings', 'Tetapan') : t('My dashboard', 'Papan pemuka saya')} onKeyDown={keys}>
        {settings ? (
          <div className="dashBody"><div className="dashTop"><button type="button" onClick={() => setSettings(false)}><Glyph name="back" /><Sr>{t('Back to dashboard', 'Kembali ke papan pemuka')}</Sr></button><h2>{t('Settings', 'Tetapan')}</h2></div><Settings /></div>
        ) : (
          <>
            <div className="dashBody">
              <div className="dashTop"><span className="dashLogo" aria-hidden="true"><Icon name="hanger" />P<em>A</em>KAI</span><button type="button" onClick={close}><Glyph name="close" /><Sr>{t('Close', 'Tutup')}</Sr></button></div>
              <h2>{t('My dashboard', 'Papan pemuka saya')}</h2>
              <div className="stats">
                <Stat icon="hanger" value={inventory.length} label={t('Clothes in my wardrobe', 'Pakaian dalam almari')} onClick={() => visit(1)} />
                <Stat icon="sparkle" value={looks >= 100 ? '100+' : looks} label={t('Outfits I can make', 'Gaya boleh dipadankan')} onClick={() => visit(0, () => push({ page: 0, kind: 'browse', section: 1 }))} />
                <Stat icon="bookmark" value={savedInputs.length + bookmarks.length} label={t('Saved outfits', 'Gaya disimpan')} onClick={() => visit(savedInputs.length || !bookmarks.length ? 4 : 1)} />
                <Stat icon="worn" value={trends} label={t('Popular outfits ready', 'Gaya popular tersedia')} onClick={() => visit(0, () => push({ page: 0, kind: 'browse', section: 2 }))} />
              </div>
              <Line badge={<Glyph name="book" />} title={t('Sample outfits', 'Contoh gaya')} note={t('Browse 100 ready looks', 'Teroka 100 gaya sedia ada')} onClick={() => visit(0, () => push({ page: 0, kind: 'samples' }))} />
              <button type="button" className="primary" onClick={() => visit(3)}>{t('Add clothes', 'Tambah pakaian')}<Icon name="arrow" /></button>
            </div>
            <div className="dashFoot">
              <Line badge={<b>{name.charAt(0)}</b>} title={t('My styling choices', 'Pilihan gaya saya')} note={t('Weather, shoes and accessories', 'Cuaca, kasut dan aksesori')} onClick={() => { close(); setAiTab(2) }} />
              <Line badge={<Glyph name="gear" />} title={t('Settings', 'Tetapan')} note={`${t('Sex', 'Jantina')}: ${name} · ${t('Language', 'Bahasa')}`} onClick={() => setSettings(true)} />
            </div>
          </>
        )}
      </div>
    </>
  )
}
