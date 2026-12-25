'use client'
import { useState } from 'react'
import { SAMPLE_LOOKS } from '@/lib/data/looks'
import { CATEGORIES, TAGS } from '@/lib/i18n'
import { failureCode, failureText } from '@/lib/api'
import { AESTHETICS, GROUPS } from '@/lib/labels'
import { prioritize } from '@/lib/matching'
import type { Text } from '@/lib/types'
import { useApp } from './AppContext'
import { LookCard } from './Outfits'
import { BackLink, Chips, Icon, Photo, SourceSwitch, Tiles } from './ui'

const ALL = [{ en: 'All', ms: 'Semua' }, ...CATEGORIES]

export function WardrobePage({ filter, setFilter }: { filter: number; setFilter: (k: number) => void }) {
  const { inventory, mine, bookmarks, ctx, go, push, t } = useApp()
  const items = prioritize([...inventory].reverse(), ctx, g => [g]).filter(g => filter < 0 || g.type === filter)
  return (
    <>
      <div className="row"><h2>{t('My wardrobe', 'Almari saya')}</h2><div className="row"><button type="button" className="link" onClick={() => push({ page: 1, kind: 'profile' })}>{t('My style', 'Gaya saya')}</button><button type="button" className="link" onClick={() => go(3)}>{t('+ Add', '+ Tambah')}</button></div></div>
      <SourceSwitch />
      {!mine && (
        <>
          <div className="row heading"><h3>{t('Saved samples', 'Sampel disimpan')} · {bookmarks.length}</h3><button type="button" className="link" onClick={() => push({ page: 1, kind: 'samples' })}>{t('Browse →', 'Teroka →')}</button></div>
          {bookmarks.length ? <div className="sampleGrid">{bookmarks.map(i => <LookCard key={i} raw={SAMPLE_LOOKS[i]} />)}</div> : <p>{t('Bookmark a look on Home to keep it here.', 'Tandakan gaya di Utama untuk menyimpannya di sini.')}</p>}
          <h3 className="heading">{t('Sample pieces', 'Item sampel')}</h3>
        </>
      )}
      <Chips options={ALL} value={filter + 1} onChange={i => setFilter(i - 1)} />
      {items.length ? <Tiles items={items} /> : <button type="button" className="outline" onClick={() => go(3)}>{t('Add clothes →', 'Tambah pakaian →')}</button>}
    </>
  )
}

export function GarmentView({ id }: { id: string }) {
  const { everything, pin, setPin, stylePiece, removeGarment, push, view, stack, mine, online, relabel, t, tx } = useApp(), [asking, setAsking] = useState(false), [busy, setBusy] = useState(false), [problem, setProblem] = useState<Text | null>(null)
  const g = everything.find(item => item.id === id)
  const parent = stack[stack.length - 2], label = parent?.kind === 'root' && parent.page === 1 ? t('My wardrobe', 'Almari saya') : t('Back', 'Kembali')
  if (!g) return <><BackLink label={label} /><p>{t('This item is no longer in your wardrobe.', 'Item ini tiada lagi dalam almari anda.')}</p></>
  const upload = g.sample === undefined && !!g.version, active = upload === mine, l = g.labels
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
        <Photo g={g} label={tx(g.name)} /><h2>{tx(g.name)}</h2><i className="dot" style={{ background: g.color }} />{tx(l ? GROUPS[l.group] : CATEGORIES[g.type])}{!upload && ' · ' + (g.sample === undefined ? t('Outfit Library', 'Koleksi Gaya') : t('Sample', 'Sampel'))}
        {facts.length > 0 && <div className="muted">{facts.join(' · ')}</div>}
        {upload && !l && online && <><button type="button" className="outline" disabled={busy} onClick={analyze}>{busy ? t('Analyzing…', 'Menganalisis…') : t('Add AI labels', 'Tambah label AI')}</button><div className="muted">{t('Sends this photo to Gemini.', 'Menghantar foto ini kepada Gemini.')}</div></>}
        {problem && <p role="alert">{tx(problem)}</p>}
        {(upload || g.sample !== undefined) && <button type="button" className="primary" onClick={() => stylePiece(g.id)}><Icon name="sparkle" />{t('Style this piece', 'Gayakan item ini')}</button>}
        {active && (upload || g.sample !== undefined) && <button type="button" className="outline" aria-pressed={pin === g.id} onClick={() => setPin(pin === g.id ? null : g.id)}>{pin === g.id ? t('Unpin from outfits', 'Nyahpin daripada gaya') : t('Pin to outfits', 'Pin pada gaya')}</button>}
        {upload && !asking && <div className="row actions"><button type="button" className="outline" onClick={() => push({ page: view.page, kind: 'edit', id: g.id })}>{t('Edit', 'Ubah')}</button><button type="button" className="outline" onClick={() => setAsking(true)}>{t('Remove', 'Buang')}</button></div>}
        {asking && <div role="alert"><p>{t('Remove this item and its photo? Saved outfits will mark it as removed.', 'Buang item dan gambarnya? Gaya disimpan akan menandakannya sebagai dibuang.')}</p><div className="row actions"><button type="button" className="outline" autoFocus onClick={() => setAsking(false)}>{t('Keep', 'Simpan')}</button><button type="button" className="primary" onClick={() => removeGarment(g.id)}>{t('Remove', 'Buang')}</button></div></div>}
      </div>
    </>
  )
}
