/** Raise this when processing rules change. Every record is then processed again. */
export const PIPELINE = 1
export const BATCH = 12
/** Published targets. A source may supply fewer usable records; counts are never padded. */
export const QUOTAS = {
  top: 130, pants: 55, skirt: 28, shorts: 14, outerwear: 52,
  shoes: 40, boots: 16, sandals: 14, bags: 26, hats: 12, eyewear: 10, watches: 8, jewellery: 14, ties: 6,
}
export const OUTFITS_PER_PAIR = 3
/** A new catalog must keep at least this share of the published one, or the run is rejected. */
export const MIN_KEEP = 0.7
export const MIN_OUTFITS = 100
export const SEGMENTER = {
  url: 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx',
  bytes: 178_648_008, size: 1024,
}
export const LABEL_MODEL = 'gemini-3.5-flash-lite'
export const SOURCES = {
  clothing: {
    id: 'clothing', title: 'Clothing Dataset (full, 5,000+ images)', url: 'https://github.com/alexeygrigorev/clothing-dataset',
    license: 'CC0-1.0', licenseUrl: 'https://github.com/alexeygrigorev/clothing-dataset/blob/master/LICENSE',
    attribution: 'Alexey Grigorev and the contributors of the Clothing Dataset',
    changes: 'Backgrounds removed, trimmed and resized by PAKAI.',
  },
  abo: {
    id: 'abo', title: 'Amazon Berkeley Objects (ABO)', url: 'https://amazon-berkeley-objects.s3.amazonaws.com/index.html',
    license: 'CC-BY-4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    attribution: 'Images and data: Amazon.com. Dataset: Matthieu Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora (Amazon.com), Jasmine Collins and Jitendra Malik (UC Berkeley)',
    changes: 'Backgrounds removed, trimmed and resized by PAKAI.',
  },
}
/** Removed after a visual check. The label model accepted these by mistake. */
export const EXCLUDED = new Map([
  ['abo-B086XJGSTD', 'trolley'],
  ['abo-B005FTM8Y2', 'firewood carrier'],
  ['cd-a00ec63e-b4b3-4d55-a3d3-7ff895b821d1', 'faded sleeve'],
  ['cd-d03aa977-8e85-4699-b050-c83390e8bd27', 'faded leg'],
  ['cd-e920c52d-0c1e-436e-8d9a-d919bc04f557', 'crumpled'],
  ['cd-9fd19df9-36e8-41d6-9cc5-00937880d223', 'folded'],
  ['abo-B078GVS482', 'part missing'],
  ['abo-B07QDS9KTF', 'part missing'],
  ['cd-0d0bb91d-01d7-45df-827d-da96bbc44b15', 'specialist item'],
  ['cd-1d419bc1-c0a7-40b3-b0c3-c36bc62a0f47', 'cropped'],
  ['cd-7c5d766d-a300-4a89-8d60-e9bbf6bd3717', 'background left'],
  ['abo-B01KP0P7BG', 'not a fashion bag'],
])
