'use client'
import { useMemo, useState } from 'react'
import { CATEGORIES, TAGS } from '@/lib/i18n'
import { failureCode, failureText } from '@/lib/api'
import { AESTHETICS, EMPTY_LABELS, GROUPS, edit } from '@/lib/labels'
import { genderOf, isEligible, isGenderCompatible } from '@/lib/eligible'
import { prioritize, searchUrl, selection } from '@/lib/matching'
import type { Garment, Text } from '@/lib/types'
import { useApp } from './AppContext'
import { FASHIONS, FASHION_NAMES } from './ProfilePage'
import { BackLink, Chips, Icon, LibraryNote, Photo, SourceSwitch, Tiles } from './ui'

const ALL = [{ en: 'All', ms: 'Semua' }, ...CATEGORIES]

export function WardrobePage({ filter, setFilter }: { filter: number; setFilter: (k: number) => void }) {
  const { inventory, library, fashion, libraryState, readCatalogue, hasCatalogue, settings: { mine: chosen }, setSource, settings, setStarter, ctx, go, push, t } = useApp(), [clearing, setClearing] = useState(false), [every, setEvery] = useState(false)
  // Without a catalogue there is only one wardrobe to show.
  const mine = chosen || !hasCatalogue
  const full: Garment[] = mine ? [...inventory].reverse() : library.garments, pool = every ? full : full.filter(g => isGenderCompatible({ gender: genderOf(g) }, fashion)), unsure = mine ? inventory.filter(g => genderOf(g) === 'unknown') : []
  const items = useMemo(() => prioritize(pool, ctx, g => [g]).filter(g => filter < 0 || g.type === filter), [mine, every, inventory, library, ctx, filter]) // eslint-disable-line react-hooks/exhaustive-deps
  const chips = ALL.map((c, i) => { const n = i ? pool.filter(g => g.type === i - 1).length : pool.length; return { en: `${c.en} ${n}`, ms: `${c.ms} ${n}` } })
  return (
    <>
      <div className="row"><h2>{t('My wardrobe', 'Almari saya')}</h2><div className="row"><button type="button" className="link" onClick={() => push({ page: 1, kind: 'profile' })}>{t('My style', 'Gaya saya')}</button><button type="button" className="link" onClick={() => go(3)}>{t('+ Add', '+ Tambah')}</button></div></div>
      {hasCatalogue && <SourceSwitch />}
      {!mine && (
        <>
          <p>{t('Clothes you can browse. They join your wardrobe only when you tap I own this.', 'Pakaian untuk anda teroka. Ia masuk ke almari hanya apabila anda tekan Saya miliki ini.')}</p>
          {library.looks.length > 0 && <button type="button" className="outline" onClick={() => push({ page: 1, kind: 'samples' })}>{t(`See ${library.looks.length} library outfits →`, `Lihat ${library.looks.length} gaya koleksi →`)}</button>}
        </>
      )}
      {mine && settings.starter && (clearing
        ? <div className="lookbox starterNote" role="alert"><p>{t('Remove all 25 starter clothes? You can bring them back in Settings.', 'Buang semua 25 pakaian permulaan? Anda boleh memulihkannya dalam Tetapan.')}</p><div className="row actions"><button type="button" className="outline" autoFocus onClick={() => setClearing(false)}>{t('Keep', 'Simpan')}</button><button type="button" className="primary" onClick={() => { setClearing(false); setStarter(false) }}>{t('Remove', 'Buang')}</button></div></div>
        : <div className="row starterNote"><span>{t('Includes 25 starter clothes', 'Termasuk 25 pakaian permulaan')}</span><button type="button" className="link" onClick={() => setClearing(true)}>{t('Remove starter clothes', 'Buang pakaian permulaan')}</button></div>)}
      {unsure.length > 0 && <div className="lookbox needsCheck" role="status"><b>{t(`${unsure.length} to check`, `${unsure.length} untuk disemak`)}</b><p>{t('Choose Male, Female or both for these. Pakai AI will not use them until then.', 'Pilih Lelaki, Wanita atau kedua-duanya. Pakai AI tidak akan menggunakannya sebelum itu.')}</p><Tiles items={unsure} /></div>}
      {full.length > 0 && <Chips kind="switch" label={t('Clothes shown', 'Pakaian dipaparkan')} options={[FASHION_NAMES[FASHIONS.indexOf(fashion)], { en: `All clothes (${full.length})`, ms: `Semua pakaian (${full.length})` }]} value={+every} onChange={i => setEvery(!!i)} />}
      {pool.length > 0 && <Chips options={chips} value={filter + 1} onChange={i => setFilter(i - 1)} />}
      {items.length ? <Tiles items={items} />
        : !mine ? <LibraryNote state={libraryState} retry={readCatalogue} />
          : <div className="lookbox emptyCloset"><Icon name="hanger" /><b>{pool.length ? t('Nothing here yet', 'Belum ada item di sini') : t('Your wardrobe is empty', 'Almari anda kosong')}</b><p>{hasCatalogue ? t('Add a photo of your clothes, or mark library pieces you already own.', 'Tambah foto pakaian anda, atau tandakan item koleksi yang anda miliki.') : t('Add a photo of your clothes to begin.', 'Tambah foto pakaian anda untuk bermula.')}</p><button type="button" className="primary" onClick={() => go(3)}>{t('Add clothes', 'Tambah pakaian')}</button>{hasCatalogue ? <button type="button" className="outline" onClick={() => setSource(false)}>{t('Browse Outfit Library', 'Teroka Koleksi Gaya')}</button> : <button type="button" className="outline" onClick={() => push({ page: 1, kind: 'samples' })}>{t('See sample outfits', 'Lihat contoh gaya')}</button>}</div>}
    </>
  )
}

export function GarmentView({ id }: { id: string }) {
  const { everything, pin, setPin, stylePiece, removeGarment, setOwned, inventory, library, push, view, stack, online, relabel, updateGarment, ctx, fashion, setFashion, t, tx } = useApp(), [asking, setAsking] = useState(false), [busy, setBusy] = useState(false), [problem, setProblem] = useState<Text | null>(null)
  const g = everything.find(item => item.id === id)
  const parent = stack[stack.length - 2], label = parent?.kind === 'root' && parent.page === 1 ? t('My wardrobe', 'Almari saya') : t('Back', 'Kembali')
  if (!g) return <><BackLink label={label} /><p>{t('This item is no longer in your wardrobe.', 'Item ini tiada lagi dalam almari anda.')}</p></>
  const upload = !!g.version, owned = inventory.some(item => item.id === g.id), gender = genderOf(g), usable = isEligible(g, selection(ctx)), l = g.labels, credit = 'sourceId' in g ? library.sources.find(s => s.id === g.sourceId) : undefined
  const facts = l ? [tx(TAGS[l.audience ?? 0]) + (l.audience === null ? '?' : ''), l.subtype && tx(l.subtype), l.aesthetics.length ? l.aesthetics.slice(0, 2).map(i => tx(AESTHETICS[i])).join(', ') : null].filter(Boolean) : []
  const analyze = async () => {
    setBusy(true); setProblem(null)
    try { if (!await relabel(g.id, new AbortController().signal)) setProblem({ en: 'Gemini could not see a clothing item.', ms: 'Gemini tidak nampak pakaian.' }) } catch (error) { setProblem(failureText(failureCode(error))) }
    setBusy(false)
  }
  return (
    <>
      <BackLink label={label} />
      <div className="lookbox">
        <Photo g={g} label={tx(g.name)} large /><h2>{tx(g.name)}</h2><i className="dot" style={{ background: g.color }} />{tx(l ? GROUPS[l.group] : CATEGORIES[g.type])}{!upload && ' · ' + (g.sample === undefined ? t('Outfit Library', 'Koleksi Gaya') : t('Starter clothes', 'Pakaian permulaan'))}
        {facts.length > 0 && <div className="muted">{facts.join(' · ')}</div>}
        {upload && (!l || l.by === 'rules' || gender === 'unknown') && online && <><button type="button" className="outline" disabled={busy} onClick={analyze}>{busy ? t('Analyzing…', 'Menganalisis…') : t('Add AI labels', 'Tambah label AI')}</button><div className="muted">{t('Sends this photo to Gemini.', 'Menghantar foto ini kepada Gemini.')}</div></>}
        {problem && <p role="alert">{tx(problem)}</p>}
        {upload && gender === 'unknown' && <div role="status"><p>{t('Which collection is this piece for?', 'Item ini untuk koleksi yang mana?')}</p><Chips label={t('Fashion category', 'Kategori fesyen')} options={[...FASHION_NAMES, TAGS[0]]} value={-1} onChange={i => { const audience = ([1, 2, 0] as const)[i]; void updateGarment(g.id, { name: g.name, type: g.type, color: g.color, tag: audience, labels: edit(l ?? { ...EMPTY_LABELS, group: g.type }, 'audience', { audience }) }) }} /></div>}
        {!owned && g.sample === undefined && !asking && <><button type="button" className="primary" onClick={() => setAsking(true)}><Icon name="hanger" />{t('I own this', 'Saya miliki ini')}</button><a className="outline" target="_blank" rel="noopener noreferrer" href={searchUrl(g.name.en)}>{t('Find similar on Google', 'Cari yang serupa di Google')} ↗</a></>}
        {!owned && asking && <div role="alert"><p>{t('Add this to your wardrobe? Choose this only if you have this piece or one just like it. Pakai AI will use it in your outfits.', 'Tambah ke almari anda? Pilih ini hanya jika anda memiliki item ini atau yang serupa. Pakai AI akan menggunakannya dalam gaya anda.')}</p><div className="row actions"><button type="button" className="outline" autoFocus onClick={() => setAsking(false)}>{t('Cancel', 'Batal')}</button><button type="button" className="primary" onClick={() => { setOwned(g.id, true); setAsking(false) }}>{t('Yes, I own it', 'Ya, saya miliki')}</button></div></div>}
        {owned && !upload && g.sample === undefined && <div className="row ownedNote"><b>✓ {t('In your wardrobe', 'Dalam almari anda')}</b><button type="button" className="link" onClick={() => setOwned(g.id, false)}>{t('Undo', 'Buat asal')}</button></div>}
        {owned && !usable && gender !== 'unknown' && <div className="muted" role="status">{isGenderCompatible({ gender }, fashion) ? t('Not used while Modest outfits is on, because it does not give full coverage.', 'Tidak digunakan semasa Gaya menutup aurat dibuka kerana ia tidak menutup sepenuhnya.') : <>{fashion === 'male' ? t('This piece is for Female outfits.', 'Item ini untuk gaya Wanita.') : t('This piece is for Male outfits.', 'Item ini untuk gaya Lelaki.')} <button type="button" className="link" onClick={() => setFashion(fashion === 'male' ? 'female' : 'male')}>{fashion === 'male' ? t('Switch to Female', 'Tukar ke Wanita') : t('Switch to Male', 'Tukar ke Lelaki')}</button></>}</div>}
        {owned && usable && <button type="button" className="primary" onClick={() => stylePiece(g.id)}><Icon name="sparkle" />{t('Style this piece', 'Gayakan item ini')}</button>}
        {owned && usable && <button type="button" className="outline" aria-pressed={pin === g.id} onClick={() => setPin(pin === g.id ? null : g.id)}>{pin === g.id ? t('Unpin from outfits', 'Nyahpin daripada gaya') : t('Pin to outfits', 'Pin pada gaya')}</button>}
        {upload && !asking && <div className="row actions"><button type="button" className="outline" onClick={() => push({ page: view.page, kind: 'edit', id: g.id })}>{t('Edit', 'Ubah')}</button><button type="button" className="outline" onClick={() => setAsking(true)}>{t('Remove', 'Buang')}</button></div>}
        {upload && asking && <div role="alert"><p>{t('Remove this item and its photo? Saved outfits will mark it as removed.', 'Buang item dan gambarnya? Gaya disimpan akan menandakannya sebagai dibuang.')}</p><div className="row actions"><button type="button" className="outline" autoFocus onClick={() => setAsking(false)}>{t('Keep', 'Simpan')}</button><button type="button" className="primary" onClick={() => removeGarment(g.id)}>{t('Remove', 'Buang')}</button></div></div>}
        {credit && <div className="muted credit">{t('Photo', 'Foto')}: {credit.title} · <a className="link" target="_blank" rel="noopener noreferrer" href={credit.licenseUrl}>{credit.license} ↗</a></div>}
      </div>
    </>
  )
}
