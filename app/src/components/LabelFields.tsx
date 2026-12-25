'use client'
import type { ReactNode } from 'react'
import { OCCASIONS, T, TAGS, WEATHER } from '@/lib/i18n'
import { AESTHETICS, EMPTY_LABELS, FITS, FIT_KEYS, GROUPS, MATERIALS, MATERIAL_KEYS, PATTERNS, PATTERN_KEYS, edit, overall, slotOf, toCheck, type Field, type Fit, type Group, type Labels, type Material, type Pattern } from '@/lib/labels'
import type { Category, Tag, Text } from '@/lib/types'
import { useApp } from './AppContext'

export interface Fields { name: string; type: Category; color: string; tag: Tag; labels: Labels | null }

/** Toggles any number of options. */
export function Picks({ options, value, onChange, label }: { options: Text[]; value: number[]; onChange: (next: number[]) => void; label: string }) {
  const { tx } = useApp()
  return (
    <div className="chips picks" role="group" aria-label={label}>
      {options.map((o, i) => { const on = value.includes(i); return <button key={o.en} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => onChange(on ? value.filter(v => v !== i) : [...value, i])}>{tx(o)}</button> })}
    </div>
  )
}
const WORN: Text[] = [T('Top', 'Baju atas'), T('Bottom', 'Bawahan'), T('Shoes', 'Kasut'), T('Outer layer', 'Lapisan luar'), T('Accessory', 'Aksesori'), T('Full set', 'Set penuh')]

/** Every label can be corrected. Fields Gemini was unsure about carry a Check mark. */
export function GarmentFields({ value, onChange }: { value: Fields; onChange: (change: Partial<Fields>) => void }) {
  const { t, tx } = useApp(), l: Labels = value.labels ?? { ...EMPTY_LABELS, group: value.type }, check = value.labels ? toCheck(l) : [], sure = overall(l)
  const set = (field: Field, change: Partial<Labels>, more: Partial<Fields> = {}) => onChange({ ...more, labels: edit(l, field, change) })
  const mark = (field: Field) => (check.includes(field) ? <em className="check">{t('Check', 'Semak')}</em> : null)
  const setGroup = (group: Group) => set('group', { group, full: group === 5 }, { type: slotOf(group) })
  const select = <K extends string>(id: string, field: Field, label: string, keys: readonly K[], names: Text[], now: K | null, change: (v: K | null) => void): ReactNode => (
    <div><label htmlFor={id}>{label}{mark(field)}</label>
      <select id={id} value={now ?? ''} onChange={e => change((e.target.value || null) as K | null)}><option value="">{t('Unknown', 'Tidak pasti')}</option>{names.map((n, i) => <option key={keys[i]} value={keys[i]}>{tx(n)}</option>)}</select></div>
  )
  const clothing = value.type !== 2 && value.type !== 4
  return (
    <>
      <label htmlFor="piece">{t('Item name', 'Nama item')}</label><input id="piece" maxLength={45} autoComplete="off" value={value.name} placeholder={t('Blue shirt', 'Kemeja biru')} onChange={e => onChange({ name: e.target.value })} />
      <label htmlFor="kind">{t('Category', 'Kategori')}{mark('group')}</label><select id="kind" value={l.group} onChange={e => setGroup(Number(e.target.value) as Group)}>{GROUPS.map((c, i) => <option key={i} value={i}>{tx(c)}</option>)}</select>
      {l.group === 6 && <><label htmlFor="worn">{t('Worn as', 'Dipakai sebagai')}</label><select id="worn" value={l.full ? 5 : value.type} onChange={e => { const n = Number(e.target.value); set('group', { full: n === 5 }, { type: (n === 5 ? 0 : n) as Category }) }}>{WORN.map((c, i) => <option key={i} value={i}>{tx(c)}</option>)}</select></>}
      <label htmlFor="audience">{t('Fashion category', 'Kategori fesyen')}{mark('audience')}</label>
      <select id="audience" value={value.labels ? l.audience ?? '' : value.tag || ''} onChange={e => { const audience = e.target.value === '' ? null : (Number(e.target.value) as Tag); set('audience', { audience }, { tag: audience ?? 0 }) }}>
        {[1, 2, 0].map(i => <option key={i} value={i}>{tx(TAGS[i])}</option>)}<option value="">{t('Not sure', 'Tidak pasti')}</option>
      </select>
      {l.reason && <p className="muted reason">{tx(l.reason)}</p>}
      <label className="picker"><input type="color" value={value.color} onChange={e => { onChange({ color: e.target.value, ...(value.labels ? { labels: edit(l, 'color', { colorName: null }) } : {}) }) }} />{t('Item color', 'Warna item')}{l.colorName && ' · ' + tx(l.colorName)} <small>{value.color.toUpperCase()}</small>{mark('color')}</label>
      {l.secondary.length > 0 && <div className="muted swatches">{t('Also', 'Juga')}{l.secondary.map(c => <span key={c.hex}><i className="dot" style={{ background: c.hex }} />{tx(c.name)}</span>)}</div>}
      <details className="moreLabels" open={!!value.labels && check.length > 0}>
        <summary>{t('Style details', 'Butiran gaya')}<small>{value.labels?.by === 'gemini' && sure !== null ? `${t('Confidence', 'Keyakinan')} ${Math.round(sure * 100)}%` : t('Optional', 'Pilihan')}{check.length > 0 && ` · ${check.length} ${t('to check', 'untuk disemak')}`}</small></summary>
        <label htmlFor="subtype">{t('Type', 'Jenis')}</label><input id="subtype" maxLength={40} autoComplete="off" value={l.subtype ? tx(l.subtype) : ''} placeholder={t('Button-up shirt', 'Kemeja berbutang')} onChange={e => onChange({ labels: { ...l, subtype: e.target.value ? { en: e.target.value, ms: e.target.value } : null } })} />
        <div className="pair">
          {select('material', 'material', t('Material', 'Bahan'), MATERIAL_KEYS, MATERIALS, l.material, v => set('material', { material: v as Material | null }))}
          {select('pattern', 'pattern', t('Pattern', 'Corak'), PATTERN_KEYS, PATTERNS, l.pattern, v => set('pattern', { pattern: v as Pattern | null }))}
          {clothing && select('fit', 'fit', t('Fit', 'Potongan'), FIT_KEYS, FITS, l.fit, v => set('fit', { fit: v as Fit | null }))}
          <div><label htmlFor="formality">{t('Formality', 'Tahap formal')}{mark('formality')}</label><select id="formality" value={l.formality ?? ''} onChange={e => set('formality', { formality: Number(e.target.value) || null })}><option value="">{t('Unknown', 'Tidak pasti')}</option>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}/10</option>)}</select></div>
        </div>
        {value.type !== 2 && value.type !== 4 && <div className="pair">
          {value.type !== 1 && select('sleeve', 'modest', t('Sleeves', 'Lengan'), ['long', 'short', 'none'], [T('Long', 'Panjang'), T('Short', 'Pendek'), T('Sleeveless', 'Tanpa lengan')], l.sleeve ?? null, sleeve => set('modest', { sleeve }))}
          {select('length', 'modest', t('Length', 'Kelabuhan'), ['full', 'midi', 'short'], [T('Full length', 'Labuh penuh'), T('Midi', 'Midi'), T('Short', 'Pendek')], l.length ?? null, length => set('modest', { length }))}
          {select('modest', 'modest', t('Full coverage', 'Menutup aurat'), ['yes', 'no'], [T('Yes', 'Ya'), T('No', 'Tidak')], l.modest == null ? null : l.modest ? 'yes' : 'no', v => set('modest', { modest: v === null ? null : v === 'yes' }))}
        </div>}
        <h3 className="field">{t('Fashion style', 'Gaya fesyen')}{mark('aesthetics')}</h3><Picks label={t('Fashion style', 'Gaya fesyen')} options={AESTHETICS} value={l.aesthetics} onChange={aesthetics => set('aesthetics', { aesthetics })} />
        <h3 className="field">{t('Occasions', 'Acara')}{mark('occasions')}</h3><Picks label={t('Occasions', 'Acara')} options={OCCASIONS} value={l.occasions} onChange={occasions => set('occasions', { occasions })} />
        <h3 className="field">{t('Weather', 'Cuaca')}{mark('weather')}</h3><Picks label={t('Weather', 'Cuaca')} options={WEATHER} value={l.weather} onChange={weather => set('weather', { weather })} />
        {l.goodColors.length > 0 && <div className="muted swatches">{t('Pairs well with', 'Sesuai dengan')}{l.goodColors.map(c => <i key={c} className="dot" style={{ background: c }} title={c} />)}{l.pairs.length > 0 && l.pairs.map(p => tx(GROUPS[p])).join(', ')}</div>}
      </details>
    </>
  )
}
