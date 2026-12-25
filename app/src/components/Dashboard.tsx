'use client'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ownLooks } from '@/lib/matching'
import { useApp } from './AppContext'
import { FASHIONS, FASHION_NAMES } from './ProfilePage'
import { Chips, Icon, Sr, type IconName } from './ui'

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
  const { fashion, setFashion, modest, setModest, settings, setStarter, patchSettings, lang, online, t } = useApp(), i = FASHIONS.indexOf(fashion)
  const notes = [
    t('Outfits use only Male clothes and pieces for both.', 'Gaya hanya menggunakan pakaian Lelaki dan item untuk kedua-duanya.'), t('Outfits use only Female clothes and pieces for both.', 'Gaya hanya menggunakan pakaian Wanita dan item untuk kedua-duanya.'),
  ]
  const sex = t('Sex', 'Jantina'), cover = t('Modest outfits', 'Gaya menutup aurat'), language = t('Language', 'Bahasa'), check = t('AI photo check', 'Semakan foto AI'), starter = t('Starter clothes', 'Pakaian permulaan')
  return (
    <>
      <div className="setting"><h3>{sex}</h3><p>{t('Pakai AI uses this to choose and score your outfits.', 'Pakai AI menggunakan pilihan ini untuk memilih dan memberi skor gaya anda.')}</p>
        <Chips label={sex} options={FASHION_NAMES} value={i} onChange={n => setFashion(FASHIONS[n])} />
        <p className="settingNote" aria-live="polite">{notes[i]} {t('Your other clothes stay in your wardrobe.', 'Pakaian lain kekal dalam almari anda.')}</p>
      </div>
      {fashion === 'female' && <div className="setting"><h3>{cover}</h3><p>{t('Long sleeves, loose cuts and ankle length, with a hijab when you own one.', 'Lengan panjang, potongan longgar dan labuh hingga buku lali, dengan tudung jika ada.')}</p><Chips kind="switch" label={cover} options={[{ en: 'Off', ms: 'Tutup' }, { en: 'On', ms: 'Buka' }]} value={+modest} onChange={n => setModest(!!n)} /></div>}
      <div className="setting"><h3>{language}</h3><Chips kind="switch" label={language} options={[{ en: 'English', ms: 'English' }, { en: 'Bahasa Melayu', ms: 'Bahasa Melayu' }]} value={lang === 'ms' ? 1 : 0} onChange={n => patchSettings({ lang: n ? 'ms' : 'en' })} /></div>
      <div className="setting"><h3>{starter}</h3><p>{t('25 ready pieces, so you can try outfits before adding your own.', '25 item sedia ada supaya anda boleh cuba gaya sebelum menambah pakaian sendiri.')}</p><Chips kind="switch" label={starter} options={[{ en: 'Off', ms: 'Tutup' }, { en: 'On', ms: 'Buka' }]} value={+settings.starter} onChange={n => setStarter(!!n)} /></div>
      {online && <div className="setting"><h3>{check}</h3><p>{t('When you upload clothes, Gemini can name and label them. This sends the photo to Google.', 'Apabila anda memuat naik pakaian, Gemini boleh menamakan dan melabelnya. Foto dihantar kepada Google.')}</p><Chips kind="switch" label={check} options={[{ en: 'Only when I tap', ms: 'Bila saya tekan' }, { en: 'Automatic', ms: 'Automatik' }]} value={settings.autoAnalyze ? 1 : 0} onChange={n => patchSettings({ autoAnalyze: !!n })} /></div>}
    </>
  )
}

const FOCUSABLE = 'button:not(:disabled), a[href], input, select'
/** Opened from the PAKAI logo: a summary of the wardrobe, shortcuts and settings. */
export function Dashboard({ close, openTab }: { close: () => void; openTab: (page: number) => void }) {
  const { ctx, closet: inventory, savedInputs, bookmarked, profile, fashion, setSource, push, t, tx } = useApp(), [settings, setSettings] = useState(false)
  const panel = useRef<HTMLDivElement>(null), looks = useMemo(() => ownLooks(ctx).length, [ctx]), name = tx(FASHION_NAMES[FASHIONS.indexOf(fashion)])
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
                <Stat icon="hanger" value={inventory.length} label={t('Clothes in my wardrobe', 'Pakaian dalam almari')} onClick={() => visit(1, () => setSource(true))} />
                <Stat icon="sparkle" value={looks >= 100 ? '100+' : looks} label={t('Outfits I can make', 'Gaya boleh dipadankan')} onClick={() => visit(0, () => push({ page: 0, kind: 'browse', section: 1 }))} />
                <Stat icon="bookmark" value={savedInputs.length + bookmarked.length} label={t('Saved outfits', 'Gaya disimpan')} onClick={() => visit(4)} />
                <Stat icon="worn" value={profile.counts.worn} label={t('Outfits worn', 'Gaya dipakai')} onClick={() => visit(1, () => push({ page: 1, kind: 'profile' }))} />
              </div>
              <Line badge={<Glyph name="book" />} title={t('Photo credits', 'Kredit foto')} note={t('Clothes sources and licenses', 'Sumber dan lesen pakaian')} onClick={() => visit(0, () => push({ page: 0, kind: 'credits' }))} />
              <button type="button" className="primary" onClick={() => visit(3)}>{t('Add clothes', 'Tambah pakaian')}<Icon name="arrow" /></button>
            </div>
            <div className="dashFoot">
              <Line badge={<b>{name.charAt(0)}</b>} title={t('My style profile', 'Profil gaya saya')} note={t('Saved on this device', 'Disimpan pada peranti ini')} onClick={() => visit(1, () => push({ page: 1, kind: 'profile' }))} />
              <Line badge={<Glyph name="gear" />} title={t('Settings', 'Tetapan')} note={`${t('Sex', 'Jantina')}: ${name} · ${t('Language', 'Bahasa')}`} onClick={() => setSettings(true)} />
            </div>
          </>
        )}
      </div>
    </>
  )
}
