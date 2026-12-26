// Rebuild after the app changes: node PAKAI/design/new-example/build.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url)), app = resolve(here, '../../app'), read = p => readFileSync(p, 'utf8')
const { build } = await import(pathToFileURL(resolve(app, 'node_modules/vite/dist/node/index.js')))
const images = Object.fromEntries(readdirSync(app + '/public/images').filter(f => f.endsWith('.jpg')).map(f => [f.slice(0, -4), readFileSync(`${app}/public/images/${f}`).toString('base64')]))
// The two model photos and the clothing photos are built into the page. The app itself is not changed.
const model = name => 'data:image/webp;base64,' + readFileSync(`${app}/public/models/${name}-hd.webp`).toString('base64')
const CHANGES = {
  'lib/data/library.ts': [["BASE + str(v) : ''", "((window as unknown as { photo: (n: string) => string }).photo(str(v).split('/').pop()!)) : ''"]],
  'lib/models.ts': [["'/models/male-hd.webp'", JSON.stringify(model('male'))], ["'/models/female-hd.webp'", JSON.stringify(model('female'))]],
}
const proposed = { name: 'page-only', enforce: 'pre', transform(code, id) {
  const change = CHANGES[id.replaceAll('\\', '/').split('/app/src/')[1]]
  if (!change) return
  code = code.replaceAll('\r\n', '\n')
  for (const [now, next] of change) { const after = code.replace(now, () => next); if (after === code) throw new Error(id + ' changed. Update CHANGES in build.mjs.'); code = after }
  return code
} }
const out = await build({
  configFile: false, plugins: [proposed], envDir: false, root: app, publicDir: false, logLevel: 'error', cacheDir: resolve(process.env.TEMP ?? '/tmp', 'pakai-example-cache'),
  define: { 'process.env.NODE_ENV': '"production"' }, resolve: { alias: { '@': app + '/src' }, dedupe: ['react', 'react-dom', 'fake-indexeddb', 'zod'] },
  build: { write: false, lib: { entry: here + '/entry.tsx', formats: ['iife'], name: 'PakaiExample' } },
})
const js = [out].flat()[0].output.find(o => o.type === 'chunk').code
const css = `:root{${Object.entries(images).map(([n, d]) => `--img-${n}:url(data:image/jpeg;base64,${d})`).join(';')}}\n`
  + (read(app + '/src/app/approved.css') + ['app', 'ai', 'dashboard'].map(f => read(`${app}/src/app/${f}.css`)).join('\n').replace('url(/models/female-hd.webp)', () => `url(${model('female')})`)).replace(/url\(\/images\/(\w+)\.jpg\)/g, 'var(--img-$1)').replace(/(\d+)dvh/g, 'calc(var(--ph)*.01*$1)')
// The script reads the images from the style sheet, so each is stored once.
const photos = Object.fromEntries(readdirSync(app + '/public/catalog/images').map(f => [f, readFileSync(`${app}/public/catalog/images/${f}`).toString('base64')]))
const data = ['catalog/catalog.json', 'catalog-labels.json'].map(f => JSON.stringify(JSON.parse(read(`${app}/public/${f}`))).replaceAll('</', '<\\/'))
const boot = `var PHOTOS=${JSON.stringify(photos)},CATALOGUE=${data[0]},LABELS=${data[1]},photoUrls={};
// Each clothing photo becomes a local address the first time it is needed.
function photo(n){return photoUrls[n]||(PHOTOS[n]?photoUrls[n]=URL.createObjectURL(new Blob([Uint8Array.from(atob(PHOTOS[n]),function(c){return c.charCodeAt(0)})],{type:'image/webp'})):'')}
var IMAGES=new Proxy({},{get:(_,n)=>/base64,([^)"']+)/.exec(getComputedStyle(document.documentElement).getPropertyValue('--img-'+n))[1]});\n`
const page = read(here + '/page.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => boot + js.replaceAll('</script', '<\\/script'))
writeFileSync(here + '/../PAKAI-Clothes-Design.html', page)
console.log('PAKAI-Clothes-Design.html', (page.length / 1e6).toFixed(1) + ' MB')
