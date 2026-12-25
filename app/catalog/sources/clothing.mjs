import { cached, get, sha } from '../net.mjs'

const REPO = 'alexeygrigorev/clothing-dataset'
const GROUPS = {
  'T-Shirt': 'top', Shirt: 'top', Longsleeve: 'top', Blouse: 'top', Polo: 'top', Top: 'top',
  Pants: 'pants', Skirt: 'skirt', Shorts: 'shorts', Outwear: 'outerwear', Blazer: 'outerwear', Hoodie: 'outerwear',
}
export async function version() {
  // The commit identifies the data. The atom feed needs no API token.
  const feed = await (await get(`https://github.com/${REPO}/commits/master.atom`)).text()
  const commit = feed.match(/Commit\/([0-9a-f]{40})/)?.[1]
  if (!commit) throw new Error('Clothing Dataset: no commit found')
  return commit
}
/** Columns: image, sender_id, label, kids. The set has no names, colors or styles. */
export async function list(commit, cache) {
  const csv = String(await cached(`https://raw.githubusercontent.com/${REPO}/${commit}/images.csv`, `${cache}/clothing-${commit.slice(0, 8)}.csv`))
  const [header, ...lines] = csv.trim().split(/\r?\n/)
  if (header !== 'image,sender_id,label,kids') throw new Error('Clothing Dataset: the schema changed')
  return lines.map(line => line.split(',')).filter(([, , label, kids]) => kids === 'False' && GROUPS[label]).map(([image, , label]) => ({
    id: 'cd-' + image, source: 'clothing', sourceId: image, group: GROUPS[label], url: `https://raw.githubusercontent.com/${REPO}/${commit}/images/${image}.jpg`,
    recordUrl: `https://github.com/${REPO}/blob/${commit}/images/${image}.jpg`, given: { label },
  })).sort((a, b) => (sha(a.id) < sha(b.id) ? -1 : 1))
}
