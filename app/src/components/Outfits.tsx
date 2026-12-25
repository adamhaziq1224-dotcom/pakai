'use client'
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { CATALOG } from '@/lib/data/catalog'
import { failureText } from '@/lib/api'
import { CATEGORIES, STYLES, TAGS } from '@/lib/i18n'
import { closestShot, modelPhoto, shotStyle } from '@/lib/models'
import { schemeName, scoreLook, searchUrl, shoppingLook } from '@/lib/matching'
import { PARTS, PART_NAMES, outfitAudience, verdict, type Score } from '@/lib/scoring'
import { genderOf } from '@/lib/eligible'
import type { Garment, Outfit, OutfitInput, Text } from '@/lib/types'
import { catalogShopItem, useApp } from './AppContext'
import { Icon, ModelSwitch, Photo, ShopPhoto, Sr, Strip, Tiles } from './ui'

/** The selected model full length: the photo of this exact outfit, or the closest one as inspiration. */
function ModelShot({ o, hidden }: { o: Outfit; hidden?: boolean }) {
  const { fashion, t, tx } = useApp(), exact = modelPhoto(o, fashion)?.shot, label = `${tx(TAGS[fashion === 'male' ? 1 : 2])} · ${exact === undefined ? t('AI model, styling inspiration', 'Model AI, inspirasi gaya') : t('AI model wearing this outfit', 'Model AI memakai gaya ini')}`
  return <span {...(hidden ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })} className={'portrait ' + (fashion === 'male' ? 'man' : 'woman')} style={shotStyle(exact ?? closestShot(o.pieces.filter(p => !p.deleted), fashion)) as CSSProperties} />
}
/** The cover always shows the selected model. A label says so whenever the model wears something else. */
export function Scene({ o }: { o: Outfit }) {
  const { fashion, t } = useApp(), exact = modelPhoto(o, fashion)
  if (o.pieces.length < 2) return <FlatLay o={o} />
  if (!exact || exact.shot !== undefined) return <><span className="featureCrop"><ModelShot o={o} hidden /></span>{!exact && <span className="inspo">{t('Styling inspiration', 'Inspirasi gaya')}</span>}</>
  if (exact.file) return <img className="modelCover" src={exact.file} alt="" />
  const index = exact.crop!
  return <span className="featuredPhoto" aria-hidden="true" style={{ backgroundPosition: `${index % 2 ? 99.55 : .45}% ${index > 1 ? 99.55 : .45}%` }} />
}
/** The 0 to 100 match score with each part behind it. */
export function ScoreCard({ score }: { score: Score }) {
  const { t, tx } = useApp()
  return (
    <details className="scoreCard">
      <summary><span className="scoreValue"><b>{score.total}</b>/100</span><span>{t('Match score', 'Skor padanan')} · {tx(verdict(score.total))}<small>{tx(schemeName(score))}</small></span></summary>
      <dl>{PARTS.map(p => <div key={p}><dt>{tx(PART_NAMES[p])}</dt><dd><i style={{ width: score.parts[p] + '%' }} /></dd><small>{score.parts[p]}</small></div>)}</dl>
      {score.warnings.map(w => <p key={w.en}>{tx(w)}</p>)}
    </details>
  )
}
/** The virtual model wearing these exact pieces once such a picture exists, or the closest model photo until then. */
function ModelView({ raw, o }: { raw: OutfitInput; o: Outfit }) {
  const { renders, renderKey, findRender, tryOn, online, model, fashion, t, tx } = useApp(), exact = modelPhoto(o, fashion), key = renderKey(raw), render = renders[key], url = render?.url, ready = o.pieces.every(p => !p.deleted)
  // Only this device's saved pictures are checked here. A new one needs a tap.
  useEffect(() => { if (ready) void findRender(raw) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className={'storyHero' + (!url && exact && exact.shot === undefined ? ' exactModel' : '')}>
        {url ? <img className="render" src={url} alt={`${tx(TAGS[model])} · ${t('AI picture of the full outfit', 'Gambar AI bagi gaya penuh')}`} /> : exact && exact.shot === undefined ? <Scene o={o} /> : <ModelShot o={o} />}
        <div className="caption"><span>{tx(o.occasion)}</span><strong>{tx(o.name)}</strong></div>
      </div>
      <ModelSwitch />
      {!url && <div className="muted">{exact ? t('AI model wearing this outfit. Small details can differ from the actual pieces.', 'Model AI memakai gaya ini. Butiran kecil mungkin berbeza daripada item sebenar.') : t('AI model for styling inspiration. The actual pieces are listed below.', 'Model AI sebagai inspirasi gaya. Item sebenar tertera di bawah.')}</div>}
      {url ? <div className="muted">{t('AI-generated picture. Small details can differ from the actual pieces.', 'Gambar dijana AI. Butiran kecil mungkin berbeza daripada item sebenar.')}</div>
        : online && ready && !exact && (
          <div className="tryOn">
            <button type="button" className="outline" disabled={render?.status === 'loading'} onClick={() => void tryOn(raw)}><Icon name="sparkle" />{render?.status === 'loading' ? t('Dressing the model…', 'Menggayakan model…') : t('Show on the model', 'Tunjuk pada model')}</button>
            <div className="muted" role={render?.note ? 'alert' : undefined}>{render?.note ? `${tx(failureText(render.note))} ${t('The actual pieces are listed below.', 'Item sebenar tertera di bawah.')}` : t('Sends photos of these pieces to Gemini.', 'Menghantar foto item ini kepada Gemini.')}</div>
          </div>
        )}
    </>
  )
}
/** Says whose collection a missing piece belongs to, such as "Men's beige trousers". */
const pieceName = (g: Garment): Text => {
  const gender = genderOf(g), low = g.name.en.charAt(0).toLowerCase() + g.name.en.slice(1)
  return gender === 'male' ? { en: `Men’s ${low}`, ms: `${g.name.ms} lelaki` } : gender === 'female' ? { en: `Women’s ${low}`, ms: `${g.name.ms} wanita` } : g.name
}
export function Status({ o }: { o: Outfit }) {
  const { t, tx, push, view } = useApp(), need = o.missing.length + o.buy.length, removed = o.pieces.some(p => p.deleted)
  const gaps = [...o.pieces.filter(p => o.missing.includes(p.id)).map(p => ({ name: pieceName(p), open: () => (p.deleted ? window.open(searchUrl(p.name.en), '_blank', 'noopener') : push({ page: view.page, kind: 'garment', id: p.id })) })),
    ...o.buy.map(i => ({ name: CATALOG[i].name, open: () => push({ page: view.page, kind: 'product', item: catalogShopItem(i) }) }))]
  return (
    <small className="closetStatus">
      {`${t('Ready in closet', 'Tersedia')} · ${o.count - need}/${o.count}`}
      {need > 0 && <span className="missingLine">{t('Missing', 'Belum ada')}: {gaps.slice(0, 2).map(g => tx(g.name)).join(', ')}{need > 2 && ` +${need - 2}`} <button type="button" className="link" aria-label={`${t('Find', 'Cari')} ${tx(gaps[0].name)}`} onClick={gaps[0].open}>{t('Find', 'Cari')}</button></span>}
      {removed && <span className="muted removed">{t('A piece was removed from your wardrobe.', 'Satu item telah dibuang dari almari.')}</span>}
    </small>
  )
}
export function SaveButton({ o }: { o: OutfitInput }) {
  const { isSaved, toggleSaved, t } = useApp(), kept = isSaved(o)
  return <button type="button" aria-pressed={kept} className={'storeLook' + (kept ? ' on' : '')} onClick={() => toggleSaved(o)}><Icon name="bookmark" />{kept ? t('Saved', 'Disimpan') : t('Save', 'Simpan')}</button>
}

/** Every piece of the outfit, laid flat. */
export function FlatLay({ o }: { o: Outfit }) {
  const pieces = [...o.pieces.map(g => ({ type: g.type, key: g.id, photo: <Photo g={g} large /> })), ...o.buy.map(i => ({ type: CATALOG[i].type, key: 'buy' + i, photo: <ShopPhoto id={i} /> }))].sort((a, b) => a.type - b.type)
  return <span className="flatLay" data-n={pieces.length} aria-hidden="true">{pieces.map(p => <span key={p.key}>{p.photo}</span>)}</span>
}

/** The cover opens the full outfit. The circles below it open individual garments. */
export function OutfitPreview({ raw }: { raw: OutfitInput }) {
  const { complete, setViewer, push, view, t, tx } = useApp(), o = complete(raw)
  const label = o.plan ? tx(o.occasion) : o.trend?.platform ?? (o.buy.length ? t('Shop the Look', 'Beli gaya ini') : tx(o.occasion).split(' · ')[0])
  const open = () => setViewer(raw)
  return (
    <>
      <div className="spot outfitCover">
        <button type="button" className="featureLook" onClick={open}>
          <Scene o={o} />
          <span className="label">
            <span><small>{label}</small><strong>{tx(o.name)}</strong><span className="muted">{tx(o.plan ? o.plan.palette : STYLES[o.style])}　·　{o.count}{t(' pieces', ' item')}</span></span>
            <span className="circle"><Icon name="arrow" /></span>
          </span>
        </button>
      </div>
      <div className="outfitPieces">
        {CATEGORIES.map((category, k) => {
          const owned = o.pieces.filter(p => p.type === k), buy = o.buy.filter(i => CATALOG[i].type === k), total = owned.length + buy.length
          if (!total) return null
          const names = [...owned.map(p => tx(p.name)), ...buy.map(i => tx(CATALOG[i].name))].join(', ')
          const act = () => {
            if (total > 1) open()
            else if (buy.length) push({ page: view.page, kind: 'product', item: catalogShopItem(buy[0]) })
            else if (o.missing.includes(owned[0].id)) open()
            else push({ page: view.page, kind: 'garment', id: owned[0].id })
          }
          return (
            <button key={k} type="button" className="pieceCircle" title={names} aria-label={`${tx(category)} · ${names}`} onClick={act}>
              {owned.length ? <Photo g={owned[0]} /> : <ShopPhoto id={buy[0]} />}<span>{tx(category)}</span><small>{total}</small>
            </button>
          )
        })}
      </div>
    </>
  )
}
export function LookCard({ raw }: { raw: OutfitInput }) {
  const { complete } = useApp()
  return <article className="recipe itemStory"><OutfitPreview raw={raw} /><div className="row foot"><Status o={complete(raw)} /><SaveButton o={raw} /></div></article>
}
export function BuyCard({ id, position }: { id: number; position: number }) {
  const { ctx, library, everything } = useApp()
  return <LookCard raw={shoppingLook(ctx, library.looks, everything, id, position)} />
}

const day = (date: string, lang: string) => new Date(date + 'T00:00:00').toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const FOCUSABLE = 'button:not(:disabled), a[href], input, select, [tabindex="0"]'
export function DetailSheet({ raw }: { raw: OutfitInput }) {
  const { complete, setViewer, styleLike, restyle, push, view, ctx, wear, dislike, lang, t, tx, fashion } = useApp(), o = complete(raw), score = scoreLook(o, ctx)
  const sheet = useRef<HTMLDivElement>(null), close = () => setViewer(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    sheet.current?.querySelector<HTMLElement>('.cross')?.focus()
    return () => { if (before?.isConnected) before.focus({ preventScroll: true }) }
  }, [])
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); return close() }
    if (e.key !== 'Tab') return
    const all = [...sheet.current!.querySelectorAll<HTMLElement>(FOCUSABLE)], edge = e.shiftKey ? all[0] : all[all.length - 1]
    if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus() }
  }
  const owned = o.pieces.filter(p => !o.missing.includes(p.id)), missing = o.pieces.filter(p => o.missing.includes(p.id)), link = o.trend?.link
  return (
    <>
      <div className="veil" onClick={close} />
      <div ref={sheet} className="recipeSheet" role="dialog" aria-modal="true" aria-label={tx(o.name)} onKeyDown={keys}>
        <div className="grip" />
        <button type="button" className="cross" onClick={close}><span aria-hidden="true">×</span><Sr>{t('Close', 'Tutup')}</Sr></button>
        <div className="reading" tabIndex={0}>
          <ModelView raw={raw} o={o} />
          <div className="row facts"><span>{t('Outfit category', 'Kategori gaya')} · <b>{tx(TAGS[outfitAudience(o.pieces, fashion)])}</b></span></div>
          <ScoreCard score={score} />
          <small>{t('Why this outfit works', 'Kenapa gaya ini sesuai')}</small><p>{tx(o.why)}</p>
          <p><b>{t('Styling tip', 'Tip gaya')}</b> · {tx(o.tip)}</p>
          {link && (
            <div className="lookbox trendSource">
              <b>{t('PAKAI recreation', 'Versi PAKAI')} · {o.trend!.platform}</b>
              <p>{t('Our own outfit inspired by this trend, not the original post.', 'Gaya kami sendiri berinspirasikan trend ini, bukan hantaran asal.')}</p>
              <a className="link" target="_blank" rel="noopener noreferrer" href={link.url}>{[link.publisher, link.title].filter(Boolean).join(' · ')} ↗</a>
              {link.checked && <div className="muted">{link.date ? `${t('Published', 'Diterbitkan')} ${day(link.date, lang)}` : t('No publish date shown', 'Tiada tarikh terbitan')}{` · ${t('Checked', 'Disemak')} ${day(link.checked, lang)}`}</div>}
            </div>
          )}
          {o.library && !link && !/^sample-/.test(o.library) && <div className="muted">{t('Outfit put together by PAKAI from the pieces shown.', 'Gaya disusun oleh PAKAI daripada item yang ditunjukkan.')}</div>}
          <div className="row band">{t('Palette', 'Palet')}<Strip colors={o.pieces.filter(p => !p.deleted).map(p => p.color)} /></div>
          {owned.length > 0 && <><div className="row heading"><b>{t('Pieces from your wardrobe', 'Item daripada almari')}</b><small>{owned.length}{t(' items', ' item')}</small></div><Tiles items={owned} /></>}
          {missing.length + o.buy.length > 0 && (
            <>
              <div className="row heading"><b>{t('To complete this look', 'Untuk melengkapkan gaya')}</b><small>{missing.length + o.buy.length}{t(' items', ' item')}</small></div>
              <div className="tiles">
                {missing.map(g => (g.deleted ? <a key={g.id} target="_blank" rel="noopener noreferrer" href={searchUrl(g.name.en)}><Photo g={g} />{tx(g.name)} ↗<small className="pinned">{t('Removed', 'Dibuang')}</small></a>
                  : <button key={g.id} type="button" onClick={() => push({ page: view.page, kind: 'garment', id: g.id })}><Photo g={g} large />{tx(g.name)}</button>))}
                {o.buy.map(i => <button key={i} type="button" onClick={() => push({ page: view.page, kind: 'product', item: catalogShopItem(i) })}><ShopPhoto id={i} />{tx(CATALOG[i].name)} ↗</button>)}
              </div>
            </>
          )}
          <div className="row foot"><Status o={o} /><SaveButton o={raw} /></div>
          <div className="row actions feedback">{!missing.length && <button type="button" className="outline" onClick={() => wear(raw)}>{t('Wear today', 'Pakai hari ini')}</button>}<button type="button" className="outline" onClick={() => { dislike(raw); close() }}>{t('Not for me', 'Tidak sesuai')}</button></div>
          {o.library && <button type="button" className="primary" onClick={() => styleLike(raw)}><Icon name="sparkle" />{t('Style this with my clothes', 'Gayakan dengan pakaian saya')}</button>}
          {o.savedId && <button type="button" className="primary" onClick={() => restyle(raw)}><Icon name="sparkle" />{t('Restyle in Pakai AI', 'Gayakan semula')}</button>}
        </div>
      </div>
    </>
  )
}
