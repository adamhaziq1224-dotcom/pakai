import { harmony } from './outfits.mjs'
import { sha } from './net.mjs'

/** Pages read on CHECKED. Only facts stated on them are stored. Dates are null when a page shows none. */
export const CHECKED = '2026-12-26'
export const TREND_SOURCES = {
  trendalytics: { title: 'The 10 Biggest TikTok Fashion Trends of 2026', publisher: 'The FashionTech Edit, on Trendalytics', url: 'https://trendalytics.co/trend-insights/the-10-biggest-tiktok-fashion-trends-of-2026', date: null },
  whowhatwear: { title: 'The 7 Biggest TikTok Fashion Trends of 2026', publisher: 'Who What Wear', url: 'https://www.whowhatwear.com/fashion/trends/tiktok-fashion-trends-2026', date: '2025-12-11' },
  suede: { title: '6 Ways to Style A Suede Jacket in Autumn 2026', publisher: 'Who What Wear', url: 'https://www.whowhatwear.com/fashion/outfit-ideas/how-to-wear-a-suede-jacket-autumn-2026', date: '2026-08-30' },
  khiban: { title: 'Khiban Jadi Trend Hijab Baharu', publisher: 'Mingguan Wanita', url: 'https://www.mingguanwanita.my/khiban-trend-hijab-baharu-hijabi-moden/', date: '2026-06-15' },
  virlo: { title: 'TikTok trends of December 2026', publisher: 'Virlo', url: 'https://virlo.ai/trends/2026-12', date: '2026-12-25' },
}
const LOUNGE = /shorts|sweatpant|track|lounge|jogger|legging|velour|plaid pant|printed pant|floral/i
const PLAIN = /plain|white|black|grey|gray|beige|navy|cream|brown|tan/i
/**
 * must: slots that define the look (0 top, 1 bottom, 2 shoes, 3 outerwear, 4 accessory).
 * like: preferred but optional. A trend without its defining pieces is left empty, never faked.
 */
export const TRENDS = [
  { id: 'office-siren', source: 'trendalytics', platforms: ['TikTok'], stage: 'Peaking', style: 1, name: ['Office siren', 'Office siren'], tag: 2, must: { 0: /shirt|blouse|button/i, 1: /pencil|tailored|(black|grey|navy|dark).*skirt/i }, like: { 2: /heel|pump|loafer/i, 3: /blazer/i, 4: /handbag|glasses|tote/i }, not: { 0: /t-shirt|tee|polo|plaid|flannel/i } },
  { id: 'dark-academia', source: 'trendalytics', platforms: ['TikTok'], stage: 'Rising into fall', style: 1, name: ['Dark academia', 'Dark academia'], must: { 3: /blazer|coat/i, 2: /loafer|oxford|derby|brogue/i }, not: { 0: /graphic|logo|print|t-shirt|camisole|sport|crop/i, 1: LOUNGE, 2: /pink/i }, like: { 0: /sweater|turtleneck|shirt/i, 1: /plaid|pleated|brown|grey|black|check/i, 4: /leather.*bag|satchel|watch|glasses|brown.*bag/i }, colors: /brown|burgundy|grey|black|maroon/i },
  { id: 'blokette', source: 'trendalytics', platforms: ['TikTok'], stage: 'Rising', style: 2, name: ['Blokette', 'Blokette'], tag: 2, must: { 1: /pleated|mini|flared|skater/i, 2: /sneaker|trainer/i }, like: { 3: /track|sport|zip/i, 0: /t-shirt|tee|jersey|striped|polo/i } },
  { id: 'grunge', source: 'trendalytics', platforms: ['TikTok'], stage: 'Peaking', style: 2, name: ['90s grunge', 'Grunge 90-an'], must: { 0: /plaid|check|flannel|graphic|tartan/i, 1: /jean|denim/i, 2: /boot|black.*sneaker|canvas/i }, like: { 3: /denim|leather/i } },
  { id: 'clean-girl', source: 'trendalytics', platforms: ['TikTok'], stage: 'Fading', style: 0, name: ['Clean neutrals', 'Neutral kemas'], must: { 0: /white|beige|cream|ivory/i, 1: /white|beige|cream|khaki|tan|grey|black/i }, like: { 4: /hoop|gold|earring/i, 2: /white|beige|nude|tan/i }, not: { 0: /stripe|floral|print|graphic|check|dot|plaid|sport/i, 1: /floral|print|camo|plaid|leather|track|lounge|sweatpant|distress/i, 2: /running|knit/i } },
  { id: 'gorpcore', source: 'trendalytics', platforms: ['TikTok'], stage: 'Rising', style: 2, name: ['Gorpcore', 'Gorpcore'], must: { 3: /windbreaker|rain|hooded|fleece|puffer|sport|vest|parka|zip/i, 1: /cargo|jogger|track|sweat|khaki/i, 2: /sneaker|hik|running|trainer/i }, like: { 4: /cap|beanie|backpack/i } },
  { id: 'coastal-cowgirl', source: 'trendalytics', platforms: ['TikTok'], stage: 'Rising', style: 0, name: ['Coastal cowgirl', 'Coastal cowgirl'], tag: 2, must: { 0: /shirt|blouse|linen/i, 1: /jean|denim/i, 2: /boot|sandal/i }, like: { 4: /hat|straw/i }, not: { 0: /t-shirt|tee/i } },
  { id: 'soft-girl', source: 'trendalytics', platforms: ['TikTok'], stage: 'Peaking', style: 0, name: ['Soft pastel', 'Pastel lembut'], tag: 2, must: { 0: /pink|lilac|pastel|lavender|peach|light blue|mint/i, 1: /white|beige|cream|grey|light|pink/i }, like: { 4: /pink|pearl|white/i, 2: /white|pink|beige/i } },
  { id: 'layered-tops', source: 'whowhatwear', platforms: ['TikTok'], stage: null, style: 0, name: ['Layered tops', 'Baju berlapis'], must: { 0: /t-shirt|tee|striped|graphic/i, 3: /shirt|cardigan|zip|hoodie|vest|denim/i }, like: { 1: /trouser|jean|chino/i }, not: { 1: LOUNGE } },
  { id: 'flat-cap', source: 'whowhatwear', platforms: ['TikTok'], stage: null, style: 2, name: ['Statement cap', 'Gaya topi cap'], must: { 4: /flat cap|newsboy|bucket hat|cabbie|\bcap\b/i }, like: { 0: /t-shirt|tee|sweater/i, 1: /jean|cargo|pant/i, 2: /sneaker|boot/i } },
  { id: 'nineties-skirt', source: 'suede', platforms: ['Instagram'], stage: null, style: 1, name: ['90s skirt and roll-neck', 'Skirt dan leher tinggi 90-an'], tag: 2, must: { 0: /turtleneck|roll|knit|sweater|ribbed|high.?neck/i, 1: /maxi|midi|long|pencil/i }, like: { 2: /boot|loafer|heel/i }, not: { 1: /mini|denim mini/i } },
  { id: 'khiban-layers', source: 'khiban', platforms: ['Instagram', 'TikTok'], stage: null, style: 2, name: ['Khiban street layers', 'Gaya lapis khiban'], tag: 2, modest: true, must: { 3: /denim|leather|blazer|bomber/i, 1: /wide|palazzo|maxi|long|loose|a-line|trouser/i, 2: /sneaker/i }, like: { 0: /sweater|longsleeve|long sleeve|shirt|knit/i }, not: { 0: /camisole|crop|off shoulder/i, 1: /mini/i } },
  { id: 'wearing-vs-styling', source: 'virlo', platforms: ['TikTok', 'Instagram'], stage: 'Peaking', style: 0, name: ['Wearing vs styling', 'Pakai lawan gaya'], figure: { videos: 1734, creators: 1106, asOf: '2026-12-25' }, must: { 0: PLAIN, 1: /jean|trouser|pant/i, 4: /handbag|crossbody|necklace|sunglasses|belt|clutch/i, 3: /blazer|leather jacket|denim jacket/i }, not: { 0: /graphic|print|logo|camisole/i, 1: LOUNGE } },
]
const describe = g => [g.name.en, g.subtype, g.colorName, g.material].filter(Boolean).join(' ')
const LOOKS_PER_TREND = 6

/** Recreates each trend with similar catalog pieces. These are PAKAI combinations, not the original posts. */
export function trendLooks(garments) {
  return TRENDS.map(trend => {
    const looks = new Map(), used = new Map(), slots = [0, 1, 2, 3, 4].filter(k => k < 3 || trend.must[k] || trend.like?.[k])
    for (let i = 0; i < LOOKS_PER_TREND * 2 && looks.size < LOOKS_PER_TREND; i++) {
      const wanted = trend.tag ?? (i % 2 ? 1 : 2), picked = []
      let whole = true
      for (const k of [...slots].sort((a, b) => !!trend.must[b] - !!trend.must[a] || a - b)) {
        const pool = garments.filter(g => g.type === k && (!g.tag || g.tag === wanted) && (!trend.must[k] || trend.must[k].test(describe(g))) && !trend.not?.[k]?.test(describe(g)) &&
          !(trend.modest && (g.group === 'shorts' || /mini|short.?sleeve|t-shirt|tank|sleeveless/i.test(describe(g)))))
        const best = pool.map(g => ({ g, s: (trend.like?.[k]?.test(describe(g)) ? 1.5 : 0) + (trend.colors?.test(describe(g)) ? .8 : 0) + picked.reduce((n, p) => n + harmony(p.color, g.color), 0) / Math.max(1, picked.length) - (used.get(g.id) ?? 0) * 1.1 + parseInt(sha(trend.id + g.id, 4), 16) / 65535 * .3 }))
          .sort((a, b) => b.s - a.s || (a.g.id < b.g.id ? -1 : 1))[0]?.g
        if (best) picked.push(best)
        else if (k < 3 || trend.must[k]) { whole = false; break }
      }
      if (!whole) continue
      const order = [0, 1, 2, 3, 4].flatMap(k => picked.filter(g => g.type === k)), ids = order.map(g => g.id)
      ids.forEach(id => used.set(id, (used.get(id) ?? 0) + 1))
      looks.set(ids.join(), { id: `t-${trend.id}-${sha(ids.join(), 8)}`, ids, tag: order.find(g => g.tag)?.tag ?? 0 })
    }
    return {
      id: trend.id, name: { en: trend.name[0], ms: trend.name[1] }, style: trend.style, platforms: trend.platforms, stage: trend.stage, figure: trend.figure ?? null,
      source: { ...TREND_SOURCES[trend.source], checked: CHECKED }, origin: 'recreation', looks: [...looks.values()],
    }
  })
}
