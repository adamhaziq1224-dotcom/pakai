// Rebuild after the app changes: node PAKAI/design/example/build.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url)), app = resolve(here, '../../app'), read = p => readFileSync(p, 'utf8')
const { build } = await import(pathToFileURL(resolve(app, 'node_modules/vite/dist/node/index.js')))
const images = Object.fromEntries(readdirSync(app + '/public/images').filter(f => f.endsWith('.jpg')).map(f => [f.slice(0, -4), readFileSync(`${app}/public/images/${f}`).toString('base64')]))
// Markup the app still needs. Applied to this page only, and skipped once the app has it.
const CHANGES = {
  'HomePage.tsx': ['id="possible"', [['{list.length ? list.map((o, i) => <LookCard key={i} raw={o} />) : <Empty outfits />}',
    '{list.length ? <Rail id="possible" className="possible">{list.map((o, i) => <LookCard key={i} raw={o} />)}</Rail> : <Empty outfits />}']]],
  'Outfits.tsx': ['className="flatLay"', [
    ['/** The cover opens the full outfit.', `/** Every piece of the outfit, laid flat. */
function FlatLay({ o }: { o: Outfit }) {
  const pieces = [...o.pieces.map(g => ({ type: g.type, key: g.id, photo: <Photo g={g} /> })), ...o.buy.map(i => ({ type: CATALOG[i].type, key: 'buy' + i, photo: <ShopPhoto id={i} /> }))].sort((a, b) => a.type - b.type)
  return <span className="flatLay" data-n={pieces.length} aria-hidden="true">{pieces.map(p => <span key={p.key}>{p.photo}</span>)}</span>
}

/** The cover opens the full outfit.`],
    ['<button type="button" className="featureLook" onClick={open}>\n          <Scene o={o} />', '<button type="button" className="featureLook" onClick={open}>\n          <FlatLay o={o} />']]],
}
const proposed = { name: 'proposed-markup', enforce: 'pre', transform(code, id) {
  const change = CHANGES[id.replaceAll('\\', '/').split('/components/')[1]]
  if (!change || code.includes(change[0])) return
  code = code.replaceAll('\r\n', '\n')
  for (const [now, next] of change[1]) { if (!code.includes(now)) throw new Error(id + ' changed. Update CHANGES in build.mjs.'); code = code.replace(now, () => next) }
  return code
} }
const out = await build({
  configFile: false, plugins: [proposed], envDir: false, root: app, publicDir: false, logLevel: 'error', cacheDir: resolve(process.env.TEMP ?? '/tmp', 'pakai-example-cache'),
  define: { 'process.env.NODE_ENV': '"production"' }, resolve: { alias: { '@': app + '/src' }, dedupe: ['react', 'react-dom', 'fake-indexeddb', 'zod'] },
  build: { write: false, lib: { entry: here + '/entry.tsx', formats: ['iife'], name: 'PakaiExample' } },
})
const js = [out].flat()[0].output.find(o => o.type === 'chunk').code
const css = `:root{${Object.entries(images).map(([n, d]) => `--img-${n}:url(data:image/jpeg;base64,${d})`).join(';')}}\n`
  + (read(app + '/src/app/approved.css') + read(app + '/src/app/app.css')).replace(/url\(\/images\/(\w+)\.jpg\)/g, 'var(--img-$1)').replace(/(\d+)dvh/g, 'calc(var(--ph)*.01*$1)')
// The script reads the images from the style sheet, so each is stored once.
const boot = `var IMAGES=new Proxy({},{get:(_,n)=>/base64,([^)"']+)/.exec(getComputedStyle(document.documentElement).getPropertyValue('--img-'+n))[1]});\n`
const page = read(here + '/page.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => boot + js.replaceAll('</script', '<\\/script'))
writeFileSync(here + '/../PAKAI-Design-Example.html', page)
console.log('PAKAI-Design-Example.html', (page.length / 1e6).toFixed(1) + ' MB')
