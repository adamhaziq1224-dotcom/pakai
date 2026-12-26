// Builds one HTML page with two live phones: node design/before-after/build.mjs <src before> <src after> <page to write>
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url)), app = resolve(here, '../../app'), pub = app + '/public', [before, after, out] = process.argv.slice(2).map(p => resolve(p).replaceAll('\\', '/'))
const { build } = await import(pathToFileURL(resolve(app, 'node_modules/vite/dist/node/index.js')))
const b64 = f => readFileSync(f).toString('base64'), files = {}
for (const [folder, test] of [['images', /\.jpg$/], ['models', /\.webp$/], ['fonts', /\.woff2$/], ['catalog/images', /\.webp$/]]) for (const f of readdirSync(`${pub}/${folder}`)) if (test.test(f)) files[`/${folder}/${f}`] = b64(`${pub}/${folder}/${f}`)
async function bundle(src) {
  const result = await build({
    configFile: false, envDir: false, root: app, publicDir: false, logLevel: 'error', cacheDir: resolve(tmpdir(), 'pakai-before-after-cache'),
    // Photo addresses are looked up in the page, because it has no server.
    plugins: [{ name: 'photos', enforce: 'pre', transform(code, id) {
      const file = id.replaceAll('\\', '/')
      if (!file.startsWith(src)) return
      if (file.endsWith('/lib/data/library.ts')) { const next = code.replace("BASE + str(v) : ''", "(window as any).photo(BASE + str(v)) : ''"); if (next === code) throw new Error('library.ts changed'); return next }
      return code.replace(/'(\/models\/[\w-]+\.webp)'/g, "(window as any).photo('$1')")
    } }],
    define: { 'process.env.NODE_ENV': '"production"' }, resolve: { alias: { '@': src }, dedupe: ['react', 'react-dom', 'zod', 'fake-indexeddb'] },
    build: { write: false, target: 'chrome111', lib: { entry: here + '/entry.tsx', formats: ['iife'], name: 'Pakai' } },
  })
  const js = [result].flat()[0].output.find(o => o.type === 'chunk').code
  const css = ['approved', 'app', 'ai', 'dashboard', 'feel'].map(f => { try { return readFileSync(`${src}/app/${f}.css`, 'utf8') } catch { return '' } }).join('\n')
  return { js: Buffer.from(js).toString('base64'), css: Buffer.from(css).toString('base64') }
}
const data = { before: await bundle(before), after: await bundle(after), files, catalog: JSON.parse(readFileSync(pub + '/catalog/catalog.json', 'utf8')), labels: JSON.parse(readFileSync(pub + '/catalog-labels.json', 'utf8')) }
const page = readFileSync(here + '/page.html', 'utf8').replace('/*DATA*/', () => 'const DATA=' + JSON.stringify(data).replaceAll('</', '<\\/') + ';')
writeFileSync(out, page)
console.log(out, (page.length / 1e6).toFixed(1) + ' MB')
