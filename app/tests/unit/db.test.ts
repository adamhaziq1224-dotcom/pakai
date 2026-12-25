import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import * as db from '@/lib/db'

/** Creates the database exactly as version 1 of the app left it. */
const seedV1 = () => new Promise<void>((resolve, reject) => {
  const request = indexedDB.open('pakai', 1)
  request.onupgradeneeded = () => {
    request.result.createObjectStore('garments', { keyPath: 'id' })
    request.result.createObjectStore('looks', { keyPath: 'id' })
    request.result.createObjectStore('settings')
  }
  request.onsuccess = () => {
    const tx = request.result.transaction(['garments', 'looks', 'settings'], 'readwrite')
    tx.objectStore('garments').put({ id: 'old', name: { en: 'Old shirt', ms: 'Baju lama' }, type: 0, color: '#112233', tag: 2, photo: new Blob(['photo']), createdAt: 5 })
    tx.objectStore('looks').put({ id: 'look', createdAt: 5, ids: ['old'], snapshot: [], style: 1, name: { en: 'A', ms: 'A' }, occasion: { en: 'A', ms: 'A' }, why: { en: 'A', ms: 'A' }, tip: { en: 'A', ms: 'A' }, buy: [], mine: true })
    tx.objectStore('settings').put({ lang: 'ms', mine: true, preference: 1, pin: 'old', bookmarks: [3] }, 'app')
    tx.oncomplete = () => { request.result.close(); resolve() }
  }
  request.onerror = () => reject(request.error)
})
it('upgrades a version 1 database without losing anything', async () => {
  await seedV1()
  const all = await db.loadAll()
  expect(all.garments).toHaveLength(1)
  expect(all.garments[0]).toMatchObject({ id: 'old', tag: 2, createdAt: 5 })
  expect(all.garments[0].labels).toBeUndefined()
  expect(all.looks.map(l => l.id)).toEqual(['look'])
  expect(all.settings).toMatchObject({ lang: 'ms', mine: true, pin: 'old', bookmarks: [3], fashion: 'male', model: 1, autoAnalyze: null, ownedLibrary: [], libraryBookmarks: [] })
  await db.deleteGarment('old')
  await db.deleteLook('look')
  await db.putSettings(db.DEFAULT_SETTINGS)
})
it('starts as male when no current preference is saved, and keeps a real choice', async () => {
  expect(db.DEFAULT_SETTINGS).toMatchObject({ fashion: 'male', model: 1 })
  for (const old of ['unisex', 'all', null]) {
    await db.putSettings({ ...db.DEFAULT_SETTINGS, lang: 'ms', fashion: old as 'male', model: 2 })
    expect((await db.loadAll()).settings).toMatchObject({ lang: 'ms', fashion: 'male', model: 1 })
  }
  await db.putSettings({ ...db.DEFAULT_SETTINGS, fashion: null as unknown as 'male', preference: 2 })
  expect((await db.loadAll()).settings).toMatchObject({ fashion: 'female', model: 2 })
  await db.putSettings({ ...db.DEFAULT_SETTINGS, fashion: 'female', model: 2 })
  expect((await db.loadAll()).settings).toMatchObject({ fashion: 'female', model: 2 })
  await db.putSettings(db.DEFAULT_SETTINGS)
})
it('keeps labels, the style profile and cached results', async () => {
  await db.putProfile({ ...(await db.loadAll()).profile, likedColors: ['blue'] })
  expect((await db.loadAll()).profile).toMatchObject({ likedColors: ['blue'], counts: { saved: 0 } })
  await db.putAnalysis('k', { items: [], photoIssue: 'none' })
  expect(await db.getAnalysis('k')).toEqual({ items: [], photoIssue: 'none' })
  expect(await db.getRender('none')).toBeNull()
})

it('stores garments, looks and settings with stable ids', async () => {
  expect((await db.loadAll()).settings).toEqual(db.DEFAULT_SETTINGS)
  const record: db.GarmentRecord = { id: 'g1', name: { en: 'Shirt', ms: 'Baju' }, type: 0, color: '#aabbcc', tag: 0, photo: new Blob(['x']), createdAt: 1 }
  await db.putGarment(record)
  await db.putGarment({ ...record, name: { en: 'Edited', ms: 'Edited' } })
  await db.putLook({ id: 'l1', createdAt: 1, ids: ['g1'], snapshot: [], style: 0, name: record.name, occasion: record.name, why: record.name, tip: record.name, buy: [], mine: true })
  await db.putSettings({ ...db.DEFAULT_SETTINGS, pin: 'g1', bookmarks: [4] })
  const all = await db.loadAll()
  expect(all.garments.map(g => [g.id, g.name.en])).toEqual([['g1', 'Edited']])
  expect(all.looks[0].ids).toEqual(['g1'])
  expect(all.settings).toMatchObject({ pin: 'g1', bookmarks: [4] })
  await db.deleteGarment('g1')
  expect((await db.loadAll()).garments).toEqual([])
})
