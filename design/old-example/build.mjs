// Rebuild after the app changes: node PAKAI/design/example/build.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url)), app = 'C:/Users/Adamh/Documents/Codex/2026-12-25/ok-right-now-i-plan-to/outputs/PAKAI/app', read = p => readFileSync(p, 'utf8')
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
const SHELL = [
  ["import { DetailSheet } from './Outfits'", `import { DetailSheet } from './Outfits'\nimport { Dashboard } from '${here.replaceAll('\\', '/')}/OldDashboard'`],
  ['[filter, setFilter] = useState(-1)\n', `[filter, setFilter] = useState(-1), [dashboard, setDashboard] = useState(false), covered = !!viewer || dashboard, logo = useRef<HTMLButtonElement>(null)
  const closeDashboard = () => { setDashboard(false); requestAnimationFrame(() => logo.current?.focus({ preventScroll: true })) }\n`],
  ['inert={!!viewer}', 'inert={covered}'],
  ['<b aria-label="PAKAI"><Icon name="hanger" />P<em>A</em>KAI</b>', `<button ref={logo} type="button" className="logo" aria-haspopup="dialog" aria-label={t('PAKAI. Open my dashboard', 'PAKAI. Buka papan pemuka saya')} onClick={() => setDashboard(true)}><b><Icon name="hanger" />P<em>A</em>KAI</b></button>`],
  ['<button type="button" aria-label={t(\'Language', '<button type="button" className="langButton" aria-label={t(\'Language'],
  ['{viewer && <DetailSheet raw={viewer} />}', '{viewer && <DetailSheet raw={viewer} />}{dashboard && <Dashboard close={closeDashboard} openTab={open} />}'],
]
const swipe = { name: 'swipe', enforce: 'pre', transform(code, id) {
  const file = id.replaceAll('\\', '/')
  if (file.endsWith('/components/Shell.tsx')) {
    code = code.replaceAll('\r\n', '\n')
    for (const [now, next] of SHELL) { if (!code.includes(now)) throw new Error('Shell: ' + now); code = code.replaceAll(now, () => next) }
    return code
  }
  if (!file.endsWith('/components/HomePage.tsx')) return
  const now = '{list.length ? list.map((o, i) => <LookCard key={i} raw={o} />) : <Empty outfits />}'
  if (!code.includes(now)) throw new Error('list not found')
  return code.replace(now, '{list.length ? <Rail id="possible" className="possible">{list.map((o, i) => <LookCard key={i} raw={o} />)}</Rail> : <Empty outfits />}')
} }
const out = await build({plugins: [swipe],
  configFile: false,  envDir: false, root: app, publicDir: false, logLevel: 'error', cacheDir: resolve(process.env.TEMP ?? '/tmp', 'pakai-example-cache'),
  define: { 'process.env.NODE_ENV': '"production"' }, resolve: { alias: { '@': app + '/src' }, dedupe: ['react', 'react-dom', 'fake-indexeddb', 'zod'] },
  build: { write: false, lib: { entry: here + '/entry.tsx', formats: ['iife'], name: 'PakaiExample' } },
})
const js = [out].flat()[0].output.find(o => o.type === 'chunk').code
const css = `:root{${Object.entries(images).map(([n, d]) => `--img-${n}:url(data:image/jpeg;base64,${d})`).join(';')}}\n`
  + (read(app + '/src/app/approved.css') + read(here + '/app.css') + read(here + '/../../app/src/app/dashboard.css')).replace(/url\(\/images\/(\w+)\.jpg\)/g, 'var(--img-$1)').replace(/(\d+)dvh/g, 'calc(var(--ph)*.01*$1)')
// The script reads the images from the style sheet, so each is stored once.
const boot = `var IMAGES=new Proxy({},{get:(_,n)=>/base64,([^)"']+)/.exec(getComputedStyle(document.documentElement).getPropertyValue('--img-'+n))[1]});\n`
const page = read(here + '/page.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => boot + js.replaceAll('</script', '<\\/script'))
writeFileSync('C:/Users/Adamh/Documents/Pakai/design/PAKAI-Old-Design.html', page)
console.log('PAKAI-Old-Design.html', (page.length / 1e6).toFixed(1) + ' MB')
