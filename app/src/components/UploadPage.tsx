'use client'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { failureCode, failureText } from '@/lib/api'
import type { ApiCode } from '@/lib/contracts'
import { CATEGORIES, T } from '@/lib/i18n'
import { guessFromFilename, prepareImage, samplePhoto, type Prepared } from '@/lib/image'
import { GROUPS } from '@/lib/labels'
import type { Category, Text } from '@/lib/types'
import { EMPTY_DRAFT, useApp } from './AppContext'
import { GarmentFields, type Fields } from './LabelFields'
import { PhotoTools, type Shown } from './PhotoTools'
import { BackLink, Icon } from './ui'

const ISSUES = {
  dark: T('The photo is dark, so some details may be wrong.', 'Gambar gelap, jadi beberapa butiran mungkin salah.'),
  blurry: T('The photo is blurry, so some details may be wrong.', 'Gambar kabur, jadi beberapa butiran mungkin salah.'),
  partly_hidden: T('Part of the item is hidden, so some details may be wrong.', 'Sebahagian item terlindung, jadi beberapa butiran mungkin salah.'),
}
/** Shows every garment found in one photo. The user decides which to keep. */
function DetectedPicker() {
  const { draft, pickDetected, t, tx } = useApp()
  if (draft.found.length < 2 || !draft.source) return null
  return (
    <div className="lookbox found" role="group" aria-label={t('Items found', 'Item ditemui')}>
      <b>{draft.found.length} {t('items found. Choose one to save.', 'item ditemui. Pilih satu untuk disimpan.')}</b>
      <div className="foundList">
        {draft.found.map((item, i) => {
          const done = draft.saved.includes(i), [y0, x0, y1, x1] = item.box, w = Math.max(60, x1 - x0), h = Math.max(60, y1 - y0)
          return (
            <button key={i} type="button" disabled={done} aria-pressed={draft.chosen === i} className={draft.chosen === i ? 'chosen' : ''} onClick={() => void pickDetected(i)}>
              <span className="crop" style={{ aspectRatio: '1' }}><img alt="" src={draft.source!.url} style={{ width: `${100000 / w}%`, height: `${100000 / h}%`, left: `${-x0 / w * 100}%`, top: `${-y0 / h * 100}%` }} /></span>
              {tx(item.name)}<small>{done ? t('Saved', 'Disimpan') : tx(GROUPS[item.labels.group])}</small>
            </button>
          )
        })}
      </div>
    </div>
  )
}

export function UploadPage() {
  const { draft, setDraft, addGarment, analyzePhoto, settings, patchSettings, online, toast, t, tx } = useApp()
  const camera = useRef<HTMLInputElement>(null), gallery = useRef<HTMLInputElement>(null), job = useRef<AbortController | null>(null)
  const [busy, setBusy] = useState(false), [problem, setProblem] = useState<Text | null>(null), [note, setNote] = useState<ApiCode | null>(null)
  useEffect(() => () => job.current?.abort(), [])
  const stop = () => { job.current?.abort(); job.current = null; setBusy(false) }

  const release = () => new Set([draft.photo?.url, draft.source?.url, draft.shown?.url]).forEach(url => url && URL.revokeObjectURL(url))
  const usePhoto = (photo: Prepared) => {
    stop()
    setProblem(null); setNote(null)
    release()
    setDraft({ ...EMPTY_DRAFT, name: draft.labels ? '' : draft.name, type: draft.labels ? 0 : draft.type, tag: draft.labels ? 0 : draft.tag, photo, source: photo, color: photo.color })
    // Automatic only after the user agreed to it once.
    if (online && settings.autoAnalyze) void analyze(photo)
  }
  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    // A phone can need a moment to hand the photo over, so a photo that does not open is tried once more.
    const open = () => prepareImage(file, file.name)
    try { usePhoto(await open().catch(() => new Promise(ok => setTimeout(ok, 500)).then(open))) } catch { toast(T('Try a JPG or PNG photo.', 'Cuba gambar JPG atau PNG.')) }
  }
  const demo = (photo: Prepared) => {
    const guess = guessFromFilename(photo.filename)
    setDraft({ ...EMPTY_DRAFT, photo, source: photo, color: photo.color, name: guess.name || t('Everyday top', 'Baju harian'), bilingual: null, type: guess.type as Category, tag: 0, origin: 'demo' })
  }
  const trySample = async () => { try { const photo = await samplePhoto(); if (online) usePhoto(photo); else demo(photo) } catch { toast(T('The sample photo could not load.', 'Foto sampel tidak dapat dimuatkan.')) } }
  const analyze = async (photo = draft.source ?? draft.photo, fresh = false) => {
    if (!photo) return toast(T('Choose a photo first.', 'Pilih foto dahulu.'))
    if (!online) return demo(photo)
    stop()
    const controller = new AbortController()
    job.current = controller
    setBusy(true); setProblem(null); setNote(null)
    try {
      if (!await analyzePhoto(photo, controller.signal, fresh)) setProblem(T('Gemini could not see a clothing item. Try another photo or fill in the details.', 'Gemini tidak nampak pakaian. Cuba foto lain atau isi butiran sendiri.'))
    } catch (error) {
      if (!controller.signal.aborted) setNote(failureCode(error))
    }
    if (job.current === controller) { job.current = null; setBusy(false) }
  }
  const clear = () => { stop(); release(); setDraft(EMPTY_DRAFT); setProblem(null); setNote(null) }
  const allow = (autoAnalyze: boolean) => { patchSettings({ autoAnalyze }); if (autoAnalyze) void analyze() }
  const asking = online && !!draft.photo && settings.autoAnalyze === null && draft.origin === 'none' && !busy && !note
  const waiting = draft.found.length > 1 && draft.chosen < 0

  return (
    <>
      <h2>{t('Add clothes', 'Tambah pakaian')}</h2><p>{t('Photograph one item against a plain background.', 'Ambil gambar satu item dengan latar kosong.')}</p>
      <div className={'drop' + (draft.photo && !waiting && draft.cleaning ? ' cleaning' : '')}>{draft.photo ? <img alt={t('Preview of your item', 'Pratonton item anda')} src={(waiting ? null : draft.shown?.url) ?? draft.photo.url} /> : <Icon name="camera" />}</div>
      {draft.photo && !waiting && <PhotoTools base={draft.photo.blob} view={draft.view} onView={view => setDraft(d => ({ ...d, view }))} onShown={(shown, cleaning) => setDraft(d => ({ ...d, shown, cleaning }))} />}
      <input ref={camera} hidden type="file" accept="image/*" capture="environment" id="camera" onChange={choose} /><input ref={gallery} hidden type="file" accept="image/*" id="gallery" onChange={choose} />
      <button type="button" className="primary" onClick={() => camera.current?.click()}><Icon name="camera" />{draft.photo ? t('Retake photo', 'Ambil semula') : t('Take photo', 'Ambil gambar')}</button>
      <button type="button" className="outline" onClick={() => gallery.current?.click()}>{t('Choose from gallery', 'Pilih dari galeri')}</button>
      {draft.photo && <button type="button" className="link" onClick={clear}>× {t('Clear photo', 'Padam gambar')}</button>}
      <div className="classify">
        <div className="row"><b><Icon name="sparkle" /> Gemini</b><small>{!online ? t('Demo only', 'Demo sahaja') : settings.autoAnalyze ? <button type="button" className="link" onClick={() => patchSettings({ autoAnalyze: false })}>{t('Automatic · Turn off', 'Automatik · Matikan')}</button> : settings.autoAnalyze === false ? <button type="button" className="link" onClick={() => patchSettings({ autoAnalyze: true })}>{t('Turn on automatic', 'Hidupkan automatik')}</button> : t('Optional', 'Pilihan')}</small></div>
        <p>{online ? settings.autoAnalyze ? t('Sends a small copy of each new photo to Google Gemini. Check the fields below before saving.', 'Menghantar salinan kecil setiap foto baharu kepada Google Gemini. Semak butiran sebelum menyimpan.')
          : t('Sends a small copy of this photo to Google Gemini when you tap the button. Check the fields below before saving.', 'Menghantar salinan kecil foto ini kepada Google Gemini apabila anda menekan butang. Semak butiran sebelum menyimpan.')
          : t('No Gemini key is set, so nothing is sent. The demo uses the filename and center color. Check the fields below.', 'Tiada kunci Gemini, jadi tiada apa dihantar. Demo guna nama fail dan warna tengah. Semak butiran di bawah.')}</p>
        {!draft.photo && <button type="button" className="outline" onClick={trySample}>{t('Try a sample photo', 'Cuba foto sampel')}</button>}
        {asking && <div className="consent"><p>{t('Analyze every new clothing photo automatically?', 'Analisis setiap foto pakaian baharu secara automatik?')}</p><div className="row actions"><button type="button" className="outline" onClick={() => allow(false)}>{t('Only when I tap', 'Hanya bila saya tekan')}</button><button type="button" className="primary" onClick={() => allow(true)}>{t('Allow', 'Benarkan')}</button></div></div>}
        {busy ? <button type="button" className="outline" onClick={stop}>{t('Analyzing… Cancel', 'Menganalisis… Batal')}</button>
          : <button type="button" className="outline" onClick={() => void analyze(undefined, draft.origin === 'gemini')}>{note ? t('Try again', 'Cuba lagi') : draft.origin !== 'none' ? t('Classify again', 'Kelaskan lagi') : t('Classify photo', 'Kelaskan foto')}</button>}
        {note && <p role="alert">{tx(failureText(note))} {t('Fill in the details yourself, or try again.', 'Isi butiran sendiri atau cuba lagi.')}</p>}
        {problem && <p role="alert">{tx(problem)}</p>}
        {draft.origin !== 'none' && !busy && !waiting && <small role="status">{draft.origin === 'demo' ? t('Demo suggestion · ', 'Cadangan demo · ') : t('Suggested category · ', 'Cadangan kategori · ')}{tx(draft.labels ? GROUPS[draft.labels.group] : CATEGORIES[draft.type])}</small>}
        {draft.issue !== 'none' && !busy && <p role="status">{tx(ISSUES[draft.issue])}</p>}
      </div>
      <DetectedPicker />
      {!waiting && <><div className="labelFields"><GarmentFields value={draft} onChange={change => setDraft(d => ({ ...d, ...change }))} /></div>
      <button type="button" className="primary" disabled={!!draft.photo && draft.cleaning} onClick={addGarment}>{t('Add to wardrobe', 'Tambah ke almari')}</button></>}
    </>
  )
}

export function EditGarment({ id }: { id: string }) {
  const { uploads, updateGarment, pictureOf, toast, t, tx } = useApp(), g = uploads.find(item => item.id === id)
  const [picture] = useState(() => pictureOf(id)), [view, setView] = useState(picture?.view ?? { original: true, turns: 0 }), [shown, setShown] = useState<Shown | null>(null), [cleaning, setCleaning] = useState(false)
  const plain = useMemo(() => (picture ? URL.createObjectURL(picture.base) : ''), [picture]), same = !!picture && view.original === picture.view.original && view.turns === picture.view.turns
  const [value, setValue] = useState<Fields>(() => ({ name: g ? tx(g.name) : '', type: g?.type ?? 0, color: g?.color ?? '#7890af', tag: g?.tag ?? 0, labels: g?.labels ?? null }))
  if (!g) return <BackLink label={t('Back', 'Kembali')} />
  const save = () => {
    const name = value.name.trim()
    if (!name) return toast(T('Name your item.', 'Namakan item anda.'))
    void updateGarment(id, { ...value, labels: value.labels ?? undefined, name: name === g.name.en || name === g.name.ms ? g.name : { en: name, ms: name } }, picture && !same ? { base: picture.base, view, shown } : undefined)
  }
  return <><BackLink label={t('Back', 'Kembali')} /><h2>{t('Edit item', 'Ubah item')}</h2><div className={'editPhoto' + (cleaning ? ' cleaning' : '')}><img src={same ? g.photo : shown?.url ?? plain} alt={tx(g.name)} /></div>{picture && <PhotoTools base={picture.base} view={view} onView={setView} onShown={(next, busy) => { setShown(next); setCleaning(busy) }} />}<GarmentFields value={value} onChange={change => setValue(v => ({ ...v, ...change }))} /><button type="button" className="primary" disabled={cleaning} onClick={save}>{t('Save changes', 'Simpan perubahan')}</button></>
}
