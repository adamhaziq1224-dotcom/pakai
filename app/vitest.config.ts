import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url))
export default defineConfig({
  resolve: { alias: { '@': at('./src'), 'server-only': at('./tests/empty.ts') } },
  // The mixed wardrobe tests score hundreds of outfits, which takes several seconds on a busy computer.
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 30_000 },
})
