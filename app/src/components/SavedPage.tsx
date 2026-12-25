'use client'
import { useApp } from './AppContext'
import { LookCard } from './Outfits'
import { ModelSwitch } from './ui'

export function SavedPage() {
  const { savedInputs, go, t } = useApp()
  return (
    <>
      <h2>{t('Saved outfits', 'Gaya disimpan')}</h2><ModelSwitch />
      {savedInputs.length ? savedInputs.map(look => <LookCard key={look.savedId} raw={look} />)
        : <><p>{t('Outfits you save appear here.', 'Gaya yang anda simpan dipaparkan di sini.')}</p><button type="button" className="primary" onClick={() => go(2)}>{t('Open Pakai AI', 'Buka Pakai AI')}</button></>}
    </>
  )
}
