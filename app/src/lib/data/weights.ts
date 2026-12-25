/** Shares of the 0 to 100 outfit score. Change them here; they are rescaled when they do not add up to 1. */
export const SCORE_WEIGHTS = { color: .25, aesthetic: .2, occasion: .15, fit: .15, preference: .1, weather: .1, accessory: .05 }
export type ScorePart = keyof typeof SCORE_WEIGHTS
export type Weights = Record<ScorePart, number>
/** Outfits at or above this score are preferred when they exist. */
export const GOOD_SCORE = 80
/** Accessories below this match score are left out. */
export const ACCESSORY_MIN = 62
