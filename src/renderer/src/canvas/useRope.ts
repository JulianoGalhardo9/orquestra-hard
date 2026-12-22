import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/lib/motion'
import { createRope, ropePath, slackBetween, STEP, stepRope, type Point, type Rope } from './rope'

interface Drawn {
  path: string
  middle: Point
}

const draw = (rope: Rope): Drawn => {
  const { x, y } = rope.points[rope.points.length >> 1]!
  return { path: ropePath(rope), middle: { x, y } }
}

/**
 * A rope between two ends. One loop runs from the first movement until the rope rests;
 * moving an end only tells that loop where to go, so dragging never interrupts it.
 */
export function useRope(ax: number, ay: number, bx: number, by: number, stacked: boolean): Drawn {
  const [drawn, setDrawn] = useState<Drawn>(() => draw(createRope({ x: ax, y: ay }, { x: bx, y: by })))
  const rope = useRef<Rope | null>(null)
  const ends = useRef({ a: { x: ax, y: ay }, b: { x: bx, y: by }, stacked })
  const frame = useRef(0)
  const quiet = useRef(0)

  useEffect(() => {
    ends.current = { a: { x: ax, y: ay }, b: { x: bx, y: by }, stacked }
    const current = (rope.current ??= createRope(ends.current.a, ends.current.b))
    quiet.current = 0
    if (frame.current) return

    const advance = () => {
      const { a, b, stacked } = ends.current
      const moved = stepRope(current, a, b, slackBetween(a, b, stacked))
      quiet.current = moved < 0.08 ? quiet.current + 1 : 0
    }
    let last = performance.now()
    let owed = STEP
    const tick = (now: number) => {
      if (prefersReducedMotion()) {
        for (let i = 0; i < 600; i++) advance()
      } else {
        // Fixed steps, so the rope moves the same on any screen; a long pause is not replayed.
        owed = Math.min(owed + (now - last) / 1000, STEP * 3)
        last = now
        for (; owed >= STEP; owed -= STEP) advance()
      }
      setDrawn(draw(current))
      frame.current = quiet.current < 20 ? requestAnimationFrame(tick) : 0
    }
    frame.current = requestAnimationFrame(tick)
  }, [ax, ay, bx, by, stacked])

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  return drawn
}
