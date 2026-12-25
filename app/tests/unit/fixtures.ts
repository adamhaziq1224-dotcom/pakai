import type { AnalysisItem } from '@/lib/contracts'

const text = (en: string) => ({ en, ms: en })
/** A complete Gemini result for one garment, based on the example in the brief. */
export const analysis = (change: Partial<AnalysisItem> = {}): AnalysisItem => ({
  name: text('oversized Oxford shirt'), category: 'Tops', wornAs: 'top', subcategory: text('Button-up shirt'), designEvidence: 'Straight cut with dropped shoulders.', genderCategory: 'Unisex', primaryColor: text('Light blue'), hexColor: '#A9C7E8',
  secondaryColors: [{ name: text('White'), hex: '#FFFFFF' }], material: 'Cotton', pattern: 'Striped', fit: 'Oversized', sleeveLength: 'Long', garmentLength: 'Full length', modestCompatible: true, aesthetics: ['Smart Casual', 'Minimalist'], occasions: ['Campus', 'Office', 'Casual Day'], weather: ['Mild', 'Hot'], formality: 6,
  matchingColors: ['#112233'], worksWith: ['Bottoms'], confidence: { genderCategory: .9, category: .98, color: .95, material: .6, pattern: .95, fit: .9, aesthetics: .85, occasions: .8, weather: .8, formality: .8, modest: .9 },
  reasoning: text('The relaxed cut suits several categories.'), box: [0, 0, 500, 500], ...change,
})
