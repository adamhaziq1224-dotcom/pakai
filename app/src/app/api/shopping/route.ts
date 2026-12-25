import { shoppingReply, shoppingRequest } from '@/lib/contracts'
import { CATALOG } from '@/lib/data/catalog'
import { clip, clipText, generateJson, route } from '@/lib/server/gemini'
import { SHOPPING_PROMPT, describe } from '@/lib/server/prompts'

export const POST = route(shoppingRequest, 260_000, async (input, signal) => {
  const catalogOptions = input.options.map(id => ({ id, name: CATALOG[id].name.en }))
  const reply = await generateJson({ system: SHOPPING_PROMPT, schema: shoppingReply, signal, parts: [{ text: JSON.stringify({ ...describe(input), catalogOptions }) }] })
  const owned = new Set(input.wardrobe.map(g => g.name.trim().toLowerCase())), seen = new Set<string>()
  const items = reply.items.flatMap(item => {
    // Unknown catalog IDs and pieces the user already owns are dropped.
    if (item.catalog !== null && !input.options.includes(item.catalog)) return []
    const known = item.catalog === null ? null : CATALOG[item.catalog]
    const name = known?.name ?? clipText(item.name, 60), key = name.en.toLowerCase()
    if (!name.en || owned.has(key) || seen.has(key)) return []
    if (!known && CATALOG.some(c => c.owned.test(name.en) && input.wardrobe.some(g => c.owned.test(g.name)))) return []
    seen.add(key)
    return [{ catalog: item.catalog, name, type: known?.type ?? item.type, search: clip(item.search, 80) || name.en, store: clip(item.store, 40), reason: clipText(item.reason, 230) }]
  })
  return { items }
})
