// Copies the PAKAI interface and its photos into the Android project: node android/web/build.mjs
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const here = dirname(fileURLToPath(import.meta.url)), web = resolve(here, '../../app'), out = resolve(here, '../app/src/main/assets/www')
const { build } = await import(pathToFileURL(resolve(web, 'node_modules/vite/dist/node/index.js')))
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
// envDir is off, so no key from .env.local can reach the app.
const result = await build({
  configFile: false, envDir: false, root: web, publicDir: false, logLevel: 'error', cacheDir: resolve(tmpdir(), 'pakai-android-cache'),
  define: { 'process.env.NODE_ENV': '"production"' }, resolve: { alias: { '@': web + '/src' }, dedupe: ['react', 'react-dom', 'zod'] },
  build: { write: false, assetsInlineLimit: 0, cssCodeSplit: false, target: 'chrome111', lib: { entry: here + '/entry.tsx', formats: ['iife'], name: 'Pakai', cssFileName: 'app' }, rolldownOptions: { external: [/^\/(images|models|fonts)\//] } },
})
for (const file of [result].flat()[0].output) {
  if (file.type === 'chunk') writeFileSync(out + '/app.js', file.code)
  else if (file.fileName.endsWith('.css')) writeFileSync(out + '/app.css', file.source)
  else throw new Error('Unexpected file ' + file.fileName)
}
cpSync(here + '/index.html', out + '/index.html')
cpSync(web + '/public', out, { recursive: true })
const text = ['app.js', 'app.css', 'index.html'].map(f => readFileSync(`${out}/${f}`, 'utf8')).join('')
if (/AIza[\w-]{30}|GEMINI_API_KEY\s*[:=]\s*["'][^"']/.test(text)) throw new Error('A key was found in the bundle')
console.log('Copied to', out)
