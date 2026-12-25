import { styleReply, styleRequest } from '@/lib/contracts'
import { CATALOG } from '@/lib/data/catalog'
import { isEligible, isGenderCompatible } from '@/lib/eligible'
import { isValidOutfit } from '@/lib/matching'
import { RouteError, clipText, generateJson, route } from '@/lib/server/gemini'
import { STYLE_PROMPT, describe } from '@/lib/server/prompts'
import { fromWire } from '@/lib/wire'

export const POST = route(styleRequest, 260_000, async (input, signal) => {
  const rules = { pin: input.pin, extras: input.extras, shoe: input.shoe, gender: input.fashion, modest: input.modest }
  // The collection rule runs before Gemini sees anything and again on its answer.
  const allowed = input.wardrobe.filter(g => isEligible(fromWire(g), rules)), wardrobe = allowed.map(fromWire), upgrades = input.upgrades.filter(id => isGenderCompatible(CATALOG[id], input.fashion)), upgradeOptions = upgrades.map(id => ({ id, name: CATALOG[id].name.en }))
  const reply = await generateJson({
    system: STYLE_PROMPT, schema: styleReply, signal, parts: [{ text: JSON.stringify({ ...describe({ ...input, wardrobe: allowed }), likes: input.taste.likes, dislikes: input.taste.avoids, avoid: input.avoidIds, pinned: input.pin, upgradeOptions }) }],
  })
  const order = new Map(input.wardrobe.map(g => [g.id, g.type])), seen = new Set<string>()
  const ideas = reply.ideas.filter(({ ids }) => isValidOutfit(ids, wardrobe, rules)).flatMap(idea => {
    const ids = [...idea.ids].sort((a, b) => order.get(a)! - order.get(b)!)
    if (seen.has(ids.join())) return []
    seen.add(ids.join())
    return [{ ids, ...(idea.name ? { name: clipText(idea.name, 48) } : {}), why: clipText(idea.why, 320), tip: clipText(idea.tip, 200) }]
  })
  if (!ideas.length) throw new RouteError('invalid_reply', 502)
  const upgrade = reply.upgrade && upgrades.includes(reply.upgrade.id) ? { id: reply.upgrade.id, reason: clipText(reply.upgrade.reason, 200) } : null
  return { ideas, upgrade }
})
