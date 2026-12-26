'use client'
import { useEffect, useState } from 'react'
import { compose, cutOut, type PhotoView } from '@/lib/clean'
import { useApp } from './AppContext'
import { Icon } from './ui'

export interface Shown { blob: Blob; url: string }
/** Cleans the photo by itself, turns it, and brings the original back. The photo it was given is never changed. */
export function PhotoTools({ base, view, onView, onShown }: { base: Blob; view: PhotoView; onView: (view: PhotoView) => void; onShown: (shown: Shown | null, cleaning: boolean) => void }) {
  const { t } = useApp(), [cut, setCut] = useState<{ of: Blob; value: Blob | null } | null>(null), known = cut?.of === base ? cut : null, [drawn, setDrawn] = useState<Blob | null>(null)
  // It counts as cleaning until the new picture is really there.
  const clean = view.original ? null : known?.value ?? null, cleaning = !view.original && (!known || (!!clean && drawn !== clean)), failed = !view.original && !!known && !known.value
  useEffect(() => {
    if (view.original || known) return
    let live = true
    void cutOut(base).then(value => { if (live) setCut({ of: base, value }) })
    return () => { live = false }
  }, [base, view.original, known]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!clean && !view.turns) return onShown(null, !view.original && !known)
    let live = true
    compose(clean ?? base, view.turns, !!clean).then(blob => { if (live) { setDrawn(clean); onShown({ blob, url: URL.createObjectURL(blob) }, !view.original && !known) } }).catch(() => { if (live) { setDrawn(clean); onShown(null, false) } })
    return () => { live = false }
  }, [base, clean, !known, view.original, view.turns]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="photoTools">
      <div className="row actions">
        <button type="button" className="outline" onClick={() => onView({ ...view, turns: (view.turns + 1) % 4 })}><Icon name="turn" />{t('Turn', 'Pusing')}</button>
        <button type="button" className="outline" onClick={() => { if (failed) setCut(null); onView({ ...view, original: failed ? false : !view.original }) }}>{failed ? t('Try cleaning again', 'Cuba bersihkan lagi') : view.original ? t('Clean photo', 'Bersihkan foto') : t('Original photo', 'Foto asal')}</button>
      </div>
      <p role="status">{cleaning ? t('Cleaning the photo on this device…', 'Membersihkan foto pada peranti ini…') : failed ? t('The clothing did not stand out, so the original photo is used.', 'Pakaian tidak jelas, jadi foto asal digunakan.') : clean ? t('Background removed on this device.', 'Latar dibuang pada peranti ini.') : ''}</p>
    </div>
  )
}
