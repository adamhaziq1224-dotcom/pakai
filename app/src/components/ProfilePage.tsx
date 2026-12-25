'use client'
import { useState } from 'react'
import { FAMILIES } from '@/lib/color'
import { OCCASIONS, T } from '@/lib/i18n'
import { AESTHETICS } from '@/lib/labels'
import { summary, timesWorn } from '@/lib/profile'
import type { Fashion, Text } from '@/lib/types'
import { useApp } from './AppContext'
import { Picks } from './LabelFields'
import { BackLink, Chips, Photo } from './ui'

export const FASHIONS: Fashion[] = ['male', 'female', 'unisex', 'all']
export const FASHION_NAMES: Text[] = [T('Male', 'Lelaki'), T('Female', 'Wanita'), T('Unisex', 'Uniseks'), T('Explore All', 'Teroka semua')]
const NOTES: Text[] = [
  T('Male and Unisex pieces come first.', 'Pakaian Lelaki dan Uniseks diutamakan.'), T('Female and Unisex pieces come first.', 'Pakaian Wanita dan Uniseks diutamakan.'),
  T('Gender-neutral pieces come first.', 'Pakaian neutral gender diutamakan.'), T('Suggestions use every category.', 'Cadangan daripada semua kategori.'),
]
/** First-run question. It sets priority only and can be changed anytime. */
export function FashionStep() {
  const { setFashion, t, tx } = useApp()
  return (
    <div className="fashionStep">
      <h2>{t('What do you like to wear?', 'Apakah gaya pakaian anda?')}</h2>
      <p>{t('This decides what appears first. Nothing is hidden, and you can change it anytime.', 'Pilihan ini menentukan apa yang dipaparkan dahulu. Tiada pakaian disembunyikan dan anda boleh menukarnya bila-bila masa.')}</p>
      {FASHIONS.map((f, i) => <button key={f} type="button" className="lookbox" onClick={() => setFashion(f)}><b>{tx(FASHION_NAMES[i])}</b><span className="muted">{tx(NOTES[i])}</span></button>)}
    </div>
  )
}
export function FashionChoice() {
  const { fashion, setFashion, t, tx } = useApp(), i = FASHIONS.indexOf(fashion), label = t('Fashion preference', 'Pilihan fesyen')
  return <><h3 className="field">{label}</h3><Chips label={label} options={FASHION_NAMES} value={i} onChange={n => setFashion(FASHIONS[n])} /><div className="muted">{tx(NOTES[i])}</div></>
}

export function ProfilePage() {
  const { profile, teach, resetProfile, uploads, everything, t, tx } = useApp(), [asking, setAsking] = useState(false)
  const s = summary(profile), c = profile.counts, color = (key: string) => FAMILIES.find(f => f.key === key)!, keys = FAMILIES.map(f => f.key), names = FAMILIES.map(f => f.name)
  const colorIndexes = (list: string[]) => list.map(k => keys.indexOf(k)).filter(i => i >= 0), learned = s.aesthetics.length + s.colors.length + s.occasions.length > 0
  const worn = uploads.map(g => ({ g, n: timesWorn(profile, g.id) })).filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 3), favorites = s.garments.flatMap(id => everything.find(g => g.id === id) ?? [])
  return (
    <>
      <BackLink label={t('Back', 'Kembali')} /><h2>{t('My style profile', 'Profil gaya saya')}</h2>
      <p>{t('Kept on this device. It adjusts your suggestions and is not used to train AI.', 'Disimpan pada peranti ini. Ia melaras cadangan anda dan tidak digunakan untuk melatih AI.')}</p>
      <FashionChoice />
      <div className="lookbox">
        <b>{t('Learned from your activity', 'Dipelajari daripada aktiviti anda')}</b>
        {learned ? (
          <dl className="learned">
            {s.aesthetics.length > 0 && <><dt>{t('Styles', 'Gaya')}</dt><dd>{s.aesthetics.map(i => tx(AESTHETICS[i])).join(', ')}</dd></>}
            {s.colors.length > 0 && <><dt>{t('Colors', 'Warna')}</dt><dd>{s.colors.map(k => <span key={k}><i className="dot" style={{ background: color(k).hex }} />{tx(color(k).name)}</span>)}</dd></>}
            {s.occasions.length > 0 && <><dt>{t('Occasions', 'Acara')}</dt><dd>{s.occasions.map(i => tx(OCCASIONS[i])).join(', ')}</dd></>}
            {favorites.length > 0 && <><dt>{t('Pieces', 'Item')}</dt><dd>{favorites.map(g => tx(g.name)).join(', ')}</dd></>}
          </dl>
        ) : <p>{t('Save, wear or skip outfits and your preferences appear here.', 'Simpan, pakai atau langkau gaya dan pilihan anda akan dipaparkan di sini.')}</p>}
        <small>{c.saved} {t('saved', 'disimpan')} · {c.worn} {t('worn', 'dipakai')} · {c.disliked} {t('disliked', 'tidak disukai')} · {c.regenerated} {t('skipped', 'dilangkau')} · {c.corrected} {t('corrections', 'pembetulan')}</small>
      </div>
      {worn.length > 0 && <div className="lookbox"><b>{t('Most worn', 'Paling kerap dipakai')}</b><div className="mini">{worn.map(({ g, n }) => <span key={g.id}><Photo g={g} label={tx(g.name)} /><small>{n}×</small></span>)}</div></div>}
      <h3 className="field">{t('Styles I like', 'Gaya yang saya suka')}</h3><Picks label={t('Styles I like', 'Gaya yang saya suka')} options={AESTHETICS} value={profile.likedAesthetics} onChange={likedAesthetics => teach(p => ({ ...p, likedAesthetics }))} />
      <h3 className="field">{t('Favorite colors', 'Warna kegemaran')}</h3><Picks label={t('Favorite colors', 'Warna kegemaran')} options={names} value={colorIndexes(profile.likedColors)} onChange={v => teach(p => ({ ...p, likedColors: v.map(i => keys[i]), avoidedColors: p.avoidedColors.filter(k => !v.includes(keys.indexOf(k))) }))} />
      <h3 className="field">{t('Colors to avoid', 'Warna yang dielakkan')}</h3><Picks label={t('Colors to avoid', 'Warna yang dielakkan')} options={names} value={colorIndexes(profile.avoidedColors)} onChange={v => teach(p => ({ ...p, avoidedColors: v.map(i => keys[i]), likedColors: p.likedColors.filter(k => !v.includes(keys.indexOf(k))) }))} />
      {asking ? <div role="alert"><p>{t('Reset everything learned and chosen here? Your clothes and saved outfits stay.', 'Set semula semua yang dipelajari dan dipilih di sini? Pakaian dan gaya disimpan akan kekal.')}</p><div className="row actions"><button type="button" className="outline" autoFocus onClick={() => setAsking(false)}>{t('Keep', 'Simpan')}</button><button type="button" className="primary" onClick={() => { resetProfile(); setAsking(false) }}>{t('Reset', 'Set semula')}</button></div></div>
        : <button type="button" className="outline" onClick={() => setAsking(true)}>{t('Reset my style profile', 'Set semula profil gaya')}</button>}
    </>
  )
}
