'use client'
import { useApp } from './AppContext'
import { BackLink, LibraryNote } from './ui'

/** Photo credits and licenses. The Amazon photos may be shown only with this credit. */
export function CreditsPage() {
  const { library, libraryState, readCatalogue, t } = useApp()
  const trends = [...new Map(library.trends.map(l => [l.trend.link.url, l.trend.link])).values()], count = (id: string) => library.garments.filter(g => g.sourceId === id).length
  return (
    <>
      <BackLink label={t('Back', 'Kembali')} /><h2>{t('Credits and licenses', 'Kredit dan lesen')}</h2>
      {library.sources.length > 0 && <p>{t('The Outfit Library uses openly licensed photos of real clothes. Thank you to the people who shared them.', 'Koleksi Gaya menggunakan foto pakaian sebenar berlesen terbuka. Terima kasih kepada semua yang berkongsi.')}</p>}
      {!library.sources.length && libraryState !== 'ready' && <LibraryNote state={libraryState} retry={readCatalogue} />}
      {library.sources.map(s => (
        <div key={s.id} className="lookbox credits">
          <b>{s.title}</b><small>{count(s.id)} {t('photos', 'foto')}</small>
          <p>{s.attribution}</p>{s.changes && <p className="muted">{t('Changes', 'Perubahan')}: {s.changes}</p>}
          <a className="link" target="_blank" rel="noopener noreferrer" href={s.licenseUrl}>{t('License', 'Lesen')} {s.license} ↗</a>{s.url && <a className="link" target="_blank" rel="noopener noreferrer" href={s.url}>{t('Source', 'Sumber')} ↗</a>}
        </div>
      ))}
      {library.garments.some(g => g.sourceId === 'studio320') && <div className="lookbox credits"><b>PAKAI Studio 320</b><small>{count('studio320')} {t('photos', 'foto')}</small><p>{t('The Outfit Library uses this collection of men’s and women’s clothes.', 'Koleksi Gaya menggunakan himpunan pakaian lelaki dan wanita ini.')}</p></div>}
      {trends.length > 0 && <div className="lookbox credits"><b>{t('Trend sources', 'Sumber trend')}</b><p>{t('Trend outfits are PAKAI recreations. No creator photo or video is used.', 'Gaya trend ialah versi PAKAI. Tiada foto atau video pencipta digunakan.')}</p>{trends.map(l => <a key={l.url} className="link" target="_blank" rel="noopener noreferrer" href={l.url}>{[l.publisher, l.title].filter(Boolean).join(' · ')} ↗</a>)}</div>}
      <div className="lookbox credits"><b>{t('Models', 'Model')}</b><p>{t('Both models are AI-generated. They are not real people.', 'Kedua-dua model dijana AI. Mereka bukan orang sebenar.')}</p></div>
      {library.sources.length > 0 && <p className="muted">{t('Names, colors and style labels were added by AI and may contain mistakes. Brand marks belong to their owners.', 'Nama, warna dan label gaya ditambah oleh AI dan mungkin mengandungi kesilapan. Tanda jenama milik pemilik masing-masing.')}</p>}
    </>
  )
}
