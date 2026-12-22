/**
 * Motion tokens, adapted from the portfolio for a tool: same curves, shorter durations.
 */

export type Bezier = [number, number, number, number]

export const EASE = {
  /** Fast start, soft landing. Entrances and most interaction. */
  out: [0.16, 1, 0.3, 1] as Bezier,
  /** Symmetric, for moves from one place to another. */
  inOut: [0.76, 0, 0.24, 1] as Bezier,
} as const

/** Seconds. */
export const DURATION = {
  interaction: 0.2,
  enter: 0.4,
} as const

export const SPRING = {
  ui: { stiffness: 400, damping: 32 },
} as const

export const transition = {
  interaction: { duration: DURATION.interaction, ease: EASE.out },
  enter: { duration: DURATION.enter, ease: EASE.out },
} as const

export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
