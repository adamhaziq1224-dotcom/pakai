/** Light touch vibration in the Android app. The website has none, and the phone's own touch feedback setting always wins. */
export type Touch = 'tap' | 'edge' | 'hold' | 'done'
/** tap: a tab or switch changed. edge: letting go now will do it. hold: a menu opened. done: saved, worn or added. */
export const buzz = (kind: Touch) => { (globalThis as { pakaiTouch?: { buzz(kind: Touch): void } }).pakaiTouch?.buzz(kind) }
/** Gives one tick each time a pull passes its limit, and arms again when the finger goes back. */
export function edge() {
  let over = false
  return (now: boolean) => { if (now && !over) buzz('edge'); over = now }
}
