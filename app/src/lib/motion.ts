/** Short, native motion. Nothing here runs when the phone asks for reduced motion. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const GLIDE = 'cubic-bezier(.22,1,.36,1)'

export interface Place { page: number; depth: number; part: number }
/** How the next screen arrives: tabs come in from their side, a deeper page rises, Back comes down, and a part of the same page only fades. */
export function arrival(from: Place, to: Place): { transform: string; duration: number } {
  if (from.page !== to.page) return { transform: `translateX(${to.page > from.page ? 25 : -25}px)`, duration: 300 }
  if (from.depth !== to.depth) return { transform: `translateY(${to.depth > from.depth ? 23 : -23}px)`, duration: 320 }
  if (from.part !== to.part) return { transform: 'none', duration: 300 }
  return { transform: 'translateY(23px)', duration: 320 }
}
export function arrive(element: HTMLElement, from: Place, to: Place) {
  if (calm()) return
  const { transform, duration } = arrival(from, to)
  element.animate([{ opacity: 0, transform }, { opacity: 1, transform: 'none' }], { duration, easing: GLIDE })
}

/** One observer for all photos: the shine moves only on photos that are on screen and still loading. */
let seen: IntersectionObserver | undefined
const watch = () => (seen ??= new IntersectionObserver(entries => { for (const e of entries) e.target.toggleAttribute('data-shine', e.isIntersecting) }))
const settle = (frame: HTMLElement, how: 'now' | 'soft' | 'failed') => { seen?.unobserve(frame); frame.removeAttribute('data-shine'); frame.dataset.ready = how }
/** Fades a photo in once it has loaded. A photo the browser already has is shown at once. */
export const photoIn = (img: HTMLImageElement | null) => {
  const frame = img?.parentElement
  if (!img || !frame) return
  if (img.complete && img.naturalWidth) return settle(frame, 'now')
  delete frame.dataset.ready
  watch().observe(frame)
  img.onload = () => settle(frame, 'soft')
  img.onerror = () => settle(frame, 'failed')
  return () => { img.onload = img.onerror = null; seen?.unobserve(frame) }
}
