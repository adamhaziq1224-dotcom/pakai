'use client'
import { useApp } from './AppContext'
import { LookCard } from './Outfits'
import { ModelSwitch } from './ui'

export function SavedPage() {
  const { savedInputs, bookmarked, hiddenSaved, fashion, setFashion, hasCatalogue, settings, libraryState, go, t } = useApp(), waiting = settings.libraryBookmarks.length > 0 && libraryState === 'loading'
  return (
    <>
      <h2>{t('Saved outfits', 'Gaya disimpan')}</h2><ModelSwitch />
      {savedInputs.map(look => <LookCard key={look.savedId} raw={look} />)}
      {bookmarked.length > 0 && <><h3 className="heading">{hasCatalogue ? t('From the Outfit Library', 'Daripada Koleksi Gaya') : t('Saved samples', 'Sampel disimpan')} · {bookmarked.length}</h3>{bookmarked.map(look => <LookCard key={look.library} raw={look} />)}</>}
      {!savedInputs.length && !bookmarked.length && !waiting && <><p>{t('Outfits you save appear here.', 'Gaya yang anda simpan dipaparkan di sini.')}</p><button type="button" className="primary" onClick={() => go(2)}>{t('Open Pakai AI', 'Buka Pakai AI')}</button></>}
      {hiddenSaved > 0 && <div className="muted">{fashion === 'male' ? t(`${hiddenSaved} saved for Female.`, `${hiddenSaved} disimpan untuk Wanita.`) : t(`${hiddenSaved} saved for Male.`, `${hiddenSaved} disimpan untuk Lelaki.`)} <button type="button" className="link" onClick={() => setFashion(fashion === 'male' ? 'female' : 'male')}>{t('Show', 'Tunjuk')}</button></div>}
    </>
  )
}
