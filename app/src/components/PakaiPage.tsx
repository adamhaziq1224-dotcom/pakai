'use client'
import { failureText } from '@/lib/api'
import { PALETTES } from '@/lib/data/palettes'
import { CATALOG } from '@/lib/data/catalog'
import { AI_TABS, CATEGORIES, DIRECTIONS, FOOTWEAR, OCCASIONS, RULES, RULE_HELP, TOGGLE, TONES, UPGRADES, WEATHER } from '@/lib/i18n'
import { buildLook, closetPalette, missingSlots, planOutfit, pool, rankLooks, scoreLook, targets } from '@/lib/matching'
import { lookKey } from '@/lib/profile'
import type { Text } from '@/lib/types'
import { catalogShopItem, useApp, type Plan } from './AppContext'
import { OutfitPreview, SaveButton, ScoreCard, Status } from './Outfits'
import { FashionChoice } from './ProfilePage'
import { Chips, Icon, Photo, ShopPhoto, Strip, Tiles } from './ui'

function ChooseGroup({ title, name, options, value, onChange }: { title: Text; name: string; options: Text[]; value: number; onChange: (i: number) => void }) {
  const { tx } = useApp()
  return <fieldset className={'planGroup ' + name}><legend>{tx(title)}</legend><div>{options.map((o, i) => <button key={o.en} type="button" aria-pressed={value === i} onClick={() => onChange(i)}>{tx(o)}</button>)}</div></fieldset>
}
/** Names whatever is fixed for the next outfit and lets the user release it. */
function FixedChoice() {
  const { pin, everything, setPin, t, tx } = useApp(), pinned = everything.find(g => g.id === pin)
  return pinned ? <button type="button" className="link fixed" onClick={() => setPin(null)}>{t('Fixed · ', 'Tetap · ')}{tx(pinned.name)} ×</button> : null
}
function Planner() {
  const { prefs, setPrefs, createOutfit, online, t } = useApp()
  return (
    <div className="planForm">
      <ChooseGroup name="destination" title={{ en: 'Where are you going?', ms: 'Ke mana anda pergi?' }} options={OCCASIONS} value={prefs.destination} onChange={destination => setPrefs({ destination })} />
      <ChooseGroup name="direction" title={{ en: 'Style direction', ms: 'Pilihan gaya' }} options={DIRECTIONS} value={prefs.direction} onChange={direction => setPrefs({ direction })} />
      <ChooseGroup name="upgrade" title={{ en: 'Wardrobe options', ms: 'Pilihan almari' }} options={UPGRADES} value={prefs.upgrade} onChange={i => setPrefs({ upgrade: i ? 1 : 0 })} />
      <div className="planNote" aria-live="polite">{prefs.upgrade ? t('Suggest one extra piece to complete your look.', 'Cadangkan satu item tambahan untuk gaya ini.') : t('Use only pieces you own.', 'Gunakan pakaian yang anda miliki sahaja.')}</div>
      <FixedChoice />
      <button type="button" className="primary" onClick={createOutfit}><Icon name="sparkle" />{t('Create my outfit', 'Cipta gaya saya')}</button>
      {online && <div className="muted transfer">{t('Item names, labels, colors and choices go to Gemini. Photos stay on this device.', 'Nama item, label, warna dan pilihan dihantar kepada Gemini. Foto kekal pada peranti.')}</div>}
    </div>
  )
}
function PaletteTab() {
  const { prefs, setPrefs, ctx, t, tx } = useApp(), inventory = pool(ctx)
  const tone = (i: number, value: string) => setPrefs({ swatches: prefs.swatches.map((c, j) => (i === j ? value : c)), custom: true, ...(i ? { rule: 0 } : {}) })
  return (
    <>
      <div className="lookbox"><b>{t('Closest wardrobe colors', 'Warna almari terdekat')}</b><Strip colors={closetPalette(ctx)} /><small>{inventory.length}{t(' pieces available', ' item tersedia')}</small></div>
      <h3 className="field">{t('Color palettes', 'Palet warna')}</h3>
      <div className="palettes">
        {PALETTES.map((p, i) => { const on = prefs.palette === i && !prefs.custom; return <button key={i} type="button" aria-pressed={on} className={on ? 'chosen' : ''} onClick={() => setPrefs({ palette: i, swatches: p.tones, custom: false })}><Strip colors={p.tones} /><span>{tx(p.name)}{on && ' ✓'}</span></button> })}
      </div>
      <h3 className="field">{t('Edit individual colors', 'Ubah warna')}</h3>
      <div className="row">{prefs.swatches.map((c, i) => <label key={i} className="picker"><input type="color" value={c} onChange={e => tone(i, e.target.value)} />{tx(TONES[i])}</label>)}</div>
      <h3 className="field">{t('Color matching', 'Padanan warna')}</h3>
      <Chips kind="switch" label={t('Color matching', 'Padanan warna')} options={RULES} value={prefs.rule} onChange={rule => setPrefs({ rule })} />
      <p>{tx(RULE_HELP[prefs.rule])}</p>
    </>
  )
}
function StylingTab() {
  const { prefs, setPrefs, ctx, pin, setPin, everything, push, t, tx } = useApp(), inventory = pool(ctx)
  const pinnedExtra = everything.find(g => g.id === pin)?.type === 4
  const note = pinnedExtra ? t('Your fixed accessory takes priority.', 'Aksesori tetap diutamakan.') : !prefs.extras ? t('Accessories are off in Styling.', 'Aksesori dimatikan dalam Tetapan.')
    : !buildLook(ctx).some(id => inventory.find(g => g.id === id)?.type === 4) ? t('No accessory suits this outfit well, so none is added.', 'Tiada aksesori yang cukup sesuai, jadi tiada yang ditambah.') : ''
  const group = (label: string, options: Text[], value: number, change: (i: number) => void, kind: 'chips' | 'switch' = 'switch') => <><h3 className="field">{label}</h3><Chips kind={kind} label={label} options={options} value={value} onChange={change} /></>
  return (
    <>
      <FashionChoice />
      <button type="button" className="link profileLink" onClick={() => push({ page: 2, kind: 'profile' })}>{t('My style profile →', 'Profil gaya saya →')}</button>
      {group(t('Weather simulation', 'Simulasi cuaca'), WEATHER, prefs.weather, weather => setPrefs({ weather }), 'chips')}
      {group(t('Footwear', 'Kasut'), FOOTWEAR, prefs.shoe, shoe => setPrefs({ shoe }))}
      {group(t('Accessories', 'Aksesori'), TOGGLE, prefs.extras, i => setPrefs({ extras: i ? 1 : 0 }))}
      {note && <div className="muted">{note}</div>}
      <label htmlFor="pin">{t('Keep one piece', 'Kekalkan satu item')}</label>
      <select id="pin" value={pin ?? ''} onChange={e => setPin(e.target.value || null)}><option value="">{t('No fixed item', 'Tiada item tetap')}</option>{inventory.map(g => <option key={g.id} value={g.id}>{tx(g.name)}</option>)}</select>
      <p>{t('A fixed item takes priority over the other filters.', 'Item tetap diutamakan berbanding penapis lain.')}</p>
    </>
  )
}

function SourceNote({ plan }: { plan: Plan }) {
  const { createOutfit, t, tx } = useApp()
  if (plan.source === 'gemini' && plan.ideas[plan.index].by === 'local') return <p className="muted source">{t('Matched on this device alongside the Gemini ideas.', 'Dipadankan pada peranti ini bersama idea Gemini.')}</p>
  if (plan.source === 'gemini') return <p className="muted source">{t('Styled by Gemini from your wardrobe.', 'Digayakan oleh Gemini daripada almari anda.')}</p>
  return (
    <div className="muted source" role={plan.note ? 'alert' : undefined}>
      {plan.note && tx(failureText(plan.note)) + ' '}{t('Matched on this device.', 'Dipadankan pada peranti ini.')}
      {plan.note && plan.note !== 'missing_key' && <> <button type="button" className="link" onClick={createOutfit}>{t('Try Gemini again', 'Cuba Gemini lagi')}</button></>}
    </div>
  )
}
function Result({ plan }: { plan: Plan }) {
  const { ctx, prefs, everything, inventory, closet, fashion, complete, clearPlan, setAiTab, nextIdea, toggleCompare, chooseIdea, dislike, wear, push, go, setSource, hasCatalogue, t, tx } = useApp()
  const top = <div className="row editRow"><button type="button" className="link" onClick={clearPlan}>← {t('Edit preferences', 'Ubah pilihan')}</button><button type="button" className="link" onClick={() => setAiTab(2)}>{tx(WEATHER[prefs.weather])} ↗</button></div>
  if (plan.status === 'loading') return (
    <>{top}<div className="lookbox loading" role="status"><Icon name="sparkle" /><b>{t('Styling your outfit…', 'Menggayakan pakaian anda…')}</b><p>{t('Gemini is matching your pieces.', 'Gemini sedang memadankan item anda.')}</p><button type="button" className="outline" onClick={clearPlan}>{t('Cancel', 'Batal')}</button></div></>
  )
  const idea = plan.ideas[plan.index], gaps = missingSlots(idea.ids, everything), pieces = idea.ids.flatMap(id => everything.filter(g => g.id === id))
  if (gaps.length) return (
    <>{top}<p role="status">{t('Your wardrobe needs pieces for ', 'Almari anda memerlukan item untuk ')}{gaps.map(k => tx(CATEGORIES[k])).join(', ')}.{inventory.length > pool(ctx).length && ' ' + (inventory.length > closet.length ? fashion === 'male' ? t('Only Male clothes are used here. Your other clothes stay in your wardrobe.', 'Hanya pakaian Lelaki digunakan di sini. Pakaian lain kekal dalam almari.') : t('Only Female clothes are used here. Your other clothes stay in your wardrobe.', 'Hanya pakaian Wanita digunakan di sini. Pakaian lain kekal dalam almari.') : t('Pieces without full coverage are left out. You can change this in Settings.', 'Item yang tidak menutup aurat tidak digunakan. Anda boleh mengubahnya dalam Tetapan.'))}</p><Tiles items={pieces} /><button type="button" className="primary" onClick={() => go(3)}>{t('Upload clothes', 'Muat naik pakaian')}</button>{hasCatalogue && <button type="button" className="outline" onClick={() => { setSource(false); go(1) }}>{t('Pick what I own from the library', 'Pilih yang saya miliki daripada koleksi')}</button>}</>
  )
  const upgrade = plan.upgrade && CATALOG[plan.upgrade.id], reason = plan.upgrade?.reason ?? upgrade?.reason
  const base = planOutfit(ctx, idea.ids, plan.upgrade?.id ?? null)
  const raw = { ...base, ...(idea.name?.en ? { name: idea.name } : {}), ...(idea.why ? { why: idea.why } : {}), ...(idea.tip ? { tip: idea.tip } : {}) }
  const full = complete(raw)
  if (upgrade && reason) raw.why = { en: `${full.why.en} ${reason.en}`, ms: `${full.why.ms} ${reason.ms}` }
  // Up to three other strong combinations, scored the same way.
  const others = [...plan.ideas.filter((_, i) => i !== plan.index), ...rankLooks(ctx).map(r => ({ ids: r.ids }))]
    .filter((x, i, all) => lookKey(x.ids) !== lookKey(idea.ids) && all.findIndex(y => lookKey(y.ids) === lookKey(x.ids)) === i).slice(0, 3)
    .map(x => { const pieces = x.ids.flatMap(id => everything.filter(g => g.id === id)); return { ids: x.ids, pieces, total: scoreLook({ ...raw, ids: x.ids, pieces }, ctx).total } }).sort((a, b) => b.total - a.total)
  const score = scoreLook(complete(raw), ctx)
  const o = complete(raw), before = plan.compare?.flatMap(id => everything.filter(g => g.id === id))
  return (
    <>
      {top}
      {before && <div className="lookbox"><div className="row"><b>{t('Before', 'Sebelum')}</b><button type="button" className="link" onClick={toggleCompare}>× {t('Close', 'Tutup')}</button></div><div className="mini">{before.map(g => <Photo key={g.id} g={g} label={tx(g.name)} />)}</div><Strip colors={before.map(g => g.color)} /></div>}
      <div className="lookbox planResult" aria-live="polite">
        <FixedChoice />
        <div className="builtPreview"><OutfitPreview raw={raw} /></div>
        <div className="row"><Status o={o} /><SaveButton o={raw} /></div>
        <SourceNote plan={plan} />
        <div className="explain"><small>{t('Why this outfit works', 'Kenapa gaya ini sesuai')}</small><p>{tx(full.why)}</p><p><b>{t('Styling tip', 'Tip gaya')}</b> · {tx(full.tip)}</p></div>
        <ScoreCard score={score} />
        <div className="row actions feedback"><button type="button" className="outline" onClick={() => wear(raw)}>{t('Wear today', 'Pakai hari ini')}</button><button type="button" className="outline" onClick={() => { dislike(raw); nextIdea(null) }}>{t('Not for me', 'Tidak sesuai')}</button></div>
      </div>
      {prefs.upgrade === 1 && (upgrade && reason
        ? <button type="button" className="productrow planUpgrade" onClick={() => push({ page: 2, kind: 'product', item: { ...catalogShopItem(upgrade.id), reason } })}><ShopPhoto id={upgrade.id} /><span><small>{t('Optional upgrade', 'Cadangan tambahan')}</small><b>{tx(upgrade.name)}</b>{tx(reason)}</span><Icon name="arrow" /></button>
        : <p>{t('Nothing useful is missing for this look.', 'Tiada item tambahan diperlukan untuk gaya ini.')}</p>)}
      <div className="row band">{t('Target', 'Sasaran')}<Strip colors={targets(prefs)} /></div>
      <div className="row band">{t('Outfit', 'Gaya')}<Strip colors={o.pieces.map(g => g.color)} /></div>
      <button type="button" className="outline" onClick={() => nextIdea(null)}><Icon name="shuffle" />{t('Try another combination', 'Cuba padanan lain')}</button>
      {others.length > 0 && <><h3 className="field">{t('Other combinations', 'Padanan lain')}</h3><div className="alternatives">{others.map(x => (
        <button key={x.ids.join()} type="button" className="productrow" onClick={() => chooseIdea(x.ids)}><span className="mini">{x.pieces.slice(0, 4).map(g => <Photo key={g.id} g={g} />)}</span><span><b>{x.total}/100</b><small>{x.pieces.slice(0, 2).map(g => tx(g.name)).join(' + ')}</small></span><Icon name="arrow" /></button>
      ))}</div></>}
      <button type="button" className="link" onClick={toggleCompare}>{plan.compare ? t('Clear comparison', 'Padam perbandingan') : t('Compare looks', 'Bandingkan gaya')}</button>
    </>
  )
}
export function PakaiPage() {
  const { aiTab, setAiTab, plan, closet: inventory, setSource, go, createOutfit, t } = useApp()
  return (
    <>
      <div className="row planTitle"><h2>Pakai AI</h2><button type="button" className="link" onClick={() => { setSource(true); go(1) }}>{t('My wardrobe', 'Almari saya')} · {inventory.length} ›</button></div>
      <Chips kind="switch" label="Pakai AI" options={AI_TABS} value={aiTab} onChange={setAiTab} />
      {aiTab === 0 && (plan ? <Result plan={plan} /> : <Planner />)}
      {aiTab === 1 && <PaletteTab />}
      {aiTab === 2 && <StylingTab />}
      {aiTab > 0 && <button type="button" className="primary" onClick={createOutfit}>{t('View outfit →', 'Lihat gaya →')}</button>}
    </>
  )
}
