// Prepares the two approved, AI-generated models as references for the try-on route.
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const photo = async name => (await sharp(fileURLToPath(new URL(`../public/models/${name}-hd.webp`, import.meta.url))).resize({ height: 1024 }).jpeg({ quality: 84 }).toBuffer()).toString('base64')
const lines = await Promise.all(['male', 'female'].map(async name => `  ${name}: '${await photo(name)}',`))
await writeFile(new URL('../src/lib/server/models.ts', import.meta.url), `import 'server-only'\n\n/** The two approved virtual models. Built by scripts/build-models.mjs from public/models. */\nexport const MODEL_PHOTOS = {\n${lines.join('\n')}\n}\n`)
