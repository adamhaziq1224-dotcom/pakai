import { styleReply, styleRequest } from '@/lib/contracts'
import { CATALOG } from '@/lib/data/catalog'
import { isValidOutfit } from '@/lib/matching'
import { RouteError, clipText, generateJson, route } from '@/lib/server/gemini'
import { STYLE_PROMPT, describe } from '@/lib/server/prompts'
import { fromWire } from '@/lib/wire'

export const POST = route(styleRequest, 260_000, async (input, signal) => {
  const upgradeOptions = input.upgrades.map(id => ({ id, name: CATALOG[id].name.en })), wardrobe = input.wardrobe.map(fromWire)
  const reply = await generateJson({
    system: STYLE_PROMPT, schema: styleReply, signal, parts: [{ text: JSON.stringify({ ...describe(input), likes: input.taste.likes, dislikes: input.taste.avoids, avoid: input.avoidIds, pinned: input.pin, upgradeOptions }) }],
  })
  const order = new Map(input.wardrobe.map(g => [g.id, g.type])), seen = new Set<string>()
  const ideas = reply.ideas.filter(({ ids }) => isValidOutfit(ids, wardrobe, input)).flatMap(idea => {
    const ids = [...idea.ids].sort((a, b) => order.get(a)! - order.get(b)!)
    if (seen.has(ids.join())) return []
    seen.add(ids.join())
    return [{ ids, ...(idea.name ? { name: clipText(idea.name, 48) } : {}), why: clipText(idea.why, 320), tip: clipText(idea.tip, 200) }]
  })
  if (!ideas.length) throw new RouteError('invalid_reply', 502)
  const upgrade = reply.upgrade && input.upgrades.includes(reply.upgrade.id) ? { id: reply.upgrade.id, reason: clipText(reply.upgrade.reason, 200) } : null
  return { ideas, upgrade }
})
