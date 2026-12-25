'use client'
import { failureText } from '@/lib/api'
import { searchUrl } from '@/lib/matching'
import { useApp, type ShopItem } from './AppContext'
import { Icon, ShopPhoto } from './ui'

const keyOf = (item: ShopItem) => item.name.en.toLowerCase()
export function ShoppingPage({ item }: { item: ShopItem }) {
  const { online, shop, shopLocal, askShopping, clearShop, back, push, view, t, tx } = useApp()
  const remote = shop.status === 'ready', rows = (remote ? shop.items : shopLocal).filter(other => keyOf(other) !== keyOf(item))
  return (
    <>
      <div className="cover"><ShopPhoto id={item.catalog} label={`${tx(item.name)} · ${t('illustration', 'ilustrasi')}`} /><button type="button" className="backshop" onClick={back}>← {t('Back', 'Kembali')}</button></div>
      <div className="sheet">
        <small>{t('SHOP THE LOOK', 'BELI GAYA INI')} · {t('Optional', 'Pilihan')}</small><h2>{tx(item.name)}</h2><p>{tx(item.reason)}</p>
        <div className="muted">{t('Suggested store · Check price and availability there', 'Cadangan kedai · Semak harga dan stok di sana')}</div>
        {item.store && <a target="_blank" rel="noopener noreferrer" href={searchUrl(`${item.store} ${item.search}`)}>{item.store} ↗</a>}
        <a target="_blank" rel="noopener noreferrer" href={searchUrl(item.search + ' buy')}><strong>Google · {tx(item.name)} ↗</strong></a>
      </div>
      <div className="shopbody">
        {online && (shop.status === 'loading'
          ? <button type="button" className="outline" onClick={clearShop}>{t('Finding pieces… Cancel', 'Mencari… Batal')}</button>
          : <><button type="button" className="primary" onClick={askShopping}>{shop.status === 'failed' ? t('Try Gemini again', 'Cuba Gemini lagi') : t('Find with Gemini', 'Cari dengan Gemini')}</button><div className="muted">{t('Sends wardrobe names, colors and preferences to Gemini. Photos stay on this device.', 'Nama, warna dan tetapan dihantar kepada Gemini. Foto kekal pada peranti.')}</div></>)}
        {shop.note && <p role="alert">{tx(failureText(shop.note))} {t('Showing local ideas.', 'Cadangan tempatan dipaparkan.')}</p>}
        <h3 className="heading">{remote ? t('Gemini suggestions', 'Cadangan Gemini') : t('More wardrobe ideas', 'Idea lain')}</h3>
        <div aria-live="polite">
          {rows.map(row => (
            <button key={keyOf(row)} type="button" className="productrow" onClick={() => push({ page: view.page, kind: 'product', item: row })}>
              <ShopPhoto id={row.catalog} /><span><b>{tx(row.name)}</b><br /><small>{row.store || 'Google'} ↗</small></span><Icon name="arrow" />
            </button>
          ))}
          {!rows.length && <p>{t('No more matches in this collection.', 'Tiada lagi padanan.')}</p>}
        </div>
      </div>
    </>
  )
}
