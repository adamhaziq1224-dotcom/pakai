'use client'
import { useApp } from './AppContext'
import { useLibrary } from './HomePage'
import { LookCard } from './Outfits'
import { Rail } from './ui'

/** Library outfits that are not saved yet, by taste. The first of each occasion leads, so the row shows different kinds of outfits. */
function Suggestions() {
  const { settings, push, t } = useApp(), looks = useLibrary().filter(o => !settings.libraryBookmarks.includes(o.library!))
  const lead = looks.filter((o, i) => looks.findIndex(x => x.occasionId === o.occasionId) === i), rows = [...lead, ...looks.filter(o => !lead.includes(o))].slice(0, 8)
  if (!rows.length) return null
  return (
    <section className="suggested" aria-label={t('You may like', 'Mungkin anda suka')}>
      <div className="row heading"><h2 className="h3">{t('You may like', 'Mungkin anda suka')}</h2><button type="button" className="link" onClick={() => push({ page: 4, kind: 'samples' })}>{t('See all →', 'Lihat semua →')}</button></div>
      <div className="muted">{t('Outfit ideas from the library. Tap Save to keep one here.', 'Idea gaya daripada koleksi. Tekan Simpan untuk menyimpannya di sini.')}</div>
      <Rail id="suggested">{rows.map(o => <LookCard key={o.library} raw={o} />)}</Rail>
    </section>
  )
}
export function SavedPage() {
  const { savedInputs, bookmarked, hiddenSaved, fashion, setFashion, settings, libraryState, go, t } = useApp(), waiting = settings.libraryBookmarks.length > 0 && libraryState === 'loading'
  return (
    <>
      <h2>{t('Saved outfits', 'Gaya disimpan')}</h2>
      {savedInputs.map(look => <LookCard key={look.savedId} raw={look} />)}
      {bookmarked.length > 0 && <><h3 className="heading">{t('From the Outfit Library', 'Daripada Koleksi Gaya')} · {bookmarked.length}</h3>{bookmarked.map(look => <LookCard key={look.library} raw={look} />)}</>}
      {!savedInputs.length && !bookmarked.length && !waiting && <><p className="savedEmpty">{t('Outfits you save appear here.', 'Gaya yang anda simpan dipaparkan di sini.')}</p><button type="button" className="primary" onClick={() => go(2)}>{t('Open Pakai AI', 'Buka Pakai AI')}</button></>}
      {hiddenSaved > 0 && <div className="muted">{fashion === 'male' ? t(`${hiddenSaved} saved for Female.`, `${hiddenSaved} disimpan untuk Wanita.`) : t(`${hiddenSaved} saved for Male.`, `${hiddenSaved} disimpan untuk Lelaki.`)} <button type="button" className="link" onClick={() => setFashion(fashion === 'male' ? 'female' : 'male')}>{t('Show', 'Tunjuk')}</button></div>}
      {savedInputs.length + bookmarked.length < 3 && !waiting && <Suggestions />}
    </>
  )
}
