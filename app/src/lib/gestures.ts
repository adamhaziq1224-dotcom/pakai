import { useEffect, useLayoutEffect, type RefObject } from 'react'
import { edge } from './haptics'
import { calm } from './motion'

/** Finger gestures. Every one repeats a button that is also on the screen, and a mouse uses those buttons. */
const START = 7, SPRING = 'cubic-bezier(.3,1.4,.5,1)'
export const HOLD = { delay: 450, slip: 9 }
export const SWIPE = { width: 76, open: .3 }
export const PULL = { close: 108, follow: .45, go: 65 }

interface Drag { axis: 'x' | 'y'; sign: () => 1 | -1; allow: (target: Element) => boolean; move: (by: number) => void; end: (by: number, flick: boolean) => void }
/** The finger lifts over a button after a gesture. That must not press it. */
export function swallowClick() {
  const stop = (e: Event) => { e.stopPropagation(); e.preventDefault() }
  // It ends by itself shortly after the finger lifts, so the next tap always counts.
  const end = () => { window.removeEventListener('pointerup', end, true); window.removeEventListener('pointercancel', end, true); setTimeout(() => window.removeEventListener('click', stop, true), 80) }
  window.addEventListener('click', stop, { capture: true, once: true })
  window.addEventListener('pointerup', end, true); window.addEventListener('pointercancel', end, true)
  return end
}
/** Follows one finger along one axis, starting after 7 px. The styles set touch-action, so normal scrolling stays with the browser. */
export function drag(element: HTMLElement, o: Drag) {
  let from: { id: number; x: number; y: number } | null = null, going = false, release = () => {}, trail: { t: number; by: number }[] = []
  const along = (e: PointerEvent) => (o.axis === 'x' ? e.clientX - from!.x : e.clientY - from!.y) * o.sign()
  const down = (e: PointerEvent) => {
    if (from || !e.isPrimary || e.pointerType === 'mouse' || !o.allow(e.target as Element)) return
    from = { id: e.pointerId, x: e.clientX, y: e.clientY }; going = false; trail = []
  }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== from?.id) return
    const by = along(e), across = Math.abs(o.axis === 'x' ? e.clientY - from.y : e.clientX - from.x)
    if (!going) {
      if (Math.max(Math.abs(by), across) < START) return
      if (by < START || across >= by) { from = null; return }
      going = true; element.setPointerCapture(e.pointerId); release = swallowClick()
    }
    trail = [...trail.filter(p => e.timeStamp - p.t < 90), { t: e.timeStamp, by }]
    o.move(Math.max(0, by))
  }
  const up = (e: PointerEvent) => {
    if (e.pointerId !== from?.id) return
    const by = along(e), first = trail[0], flick = !!first && by > 24 && (by - first.by) / Math.max(1, e.timeStamp - first.t) > .5, moved = going
    from = null; going = false
    if (moved) { release(); o.end(e.type === 'pointerup' ? Math.max(0, by) : 0, e.type === 'pointerup' && flick) }
  }
  element.addEventListener('pointerdown', down); element.addEventListener('pointermove', move); element.addEventListener('pointerup', up); element.addEventListener('pointercancel', up)
  return () => { release(); element.removeEventListener('pointerdown', down); element.removeEventListener('pointermove', move); element.removeEventListener('pointerup', up); element.removeEventListener('pointercancel', up) }
}
/** Lets go of an element, which springs back to its place. */
export function springBack(element: HTMLElement) {
  const now = element.style.translate
  element.style.translate = ''
  if (now && !calm()) element.animate([{ translate: now }, { translate: '0px 0px' }], { duration: 450, easing: SPRING })
}

/** A sheet follows the finger down. It closes after 108 px or a quick flick, and springs back otherwise. */
export function useSheetPull(sheet: RefObject<HTMLElement | null>, close: () => void, closing: boolean) {
  useEffect(() => {
    const element = sheet.current
    if (!element || closing) return
    const reading = element.querySelector<HTMLElement>('.reading'), veil = element.previousElementSibling as HTMLElement | null
    const top = () => reading?.toggleAttribute('data-top', reading.scrollTop <= 0)
    top(); reading?.addEventListener('scroll', top, { passive: true })
    const limit = edge()
    const stop = drag(element, {
      axis: 'y', sign: () => 1, allow: target => !reading || !reading.contains(target) || reading.scrollTop <= 0,
      move: by => { limit(by > PULL.close); element.style.translate = `0 ${by}px`; if (veil) veil.style.opacity = String(Math.max(.2, 1 - by / element.offsetHeight)) },
      end: (by, flick) => { limit(false); if (by > PULL.close || flick) return close(); springBack(element); if (veil) veil.style.opacity = '' },
    })
    return () => { stop(); reading?.removeEventListener('scroll', top) }
  }, [closing]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** What pulling the page down does here, if anything. The page that shows the matching button sets it. */
export const pullAction: { current: (() => void) | null } = { current: null }
export function usePull(action: (() => void) | null) {
  useLayoutEffect(() => { pullAction.current = action; return () => { if (pullAction.current === action) pullAction.current = null } })
}
