// Motion helpers.
//
// Scroll reveals and count-ups must never leave content invisible or at zero.
// They animate only when the browser can actually deliver the callbacks: an
// IntersectionObserver exists, the visitor has not asked for reduced motion,
// and the document is visible. A background tab, a reduced-motion preference
// or an in-app browser therefore gets the final state immediately.

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

export function canAnimateOnMount(): boolean {
  if (typeof window === 'undefined') return false
  if (!('IntersectionObserver' in window)) return false
  if (prefersReducedMotion()) return false
  return document.visibilityState === 'visible'
}
