import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from '@/lib/motion'
import { createRope, ropePath, slackBetween, STEP, stepRope, type Course, type Point, type Rope } from './rope'

/** Ten seconds after the last change a rope stops, whatever happens. */
const MAX_STEPS = 10 / STEP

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
 * moving an end or a card in the way only tells that loop where to go, so dragging never interrupts it.
 */
export function useRope(ax: number, ay: number, bx: number, by: number, stacked: boolean, course: Course | undefined): Drawn {
  const [drawn, setDrawn] = useState<Drawn>(() => draw(createRope({ x: ax, y: ay }, { x: bx, y: by })))
  const rope = useRef<Rope | null>(null)
  const ends = useRef({ a: { x: ax, y: ay }, b: { x: bx, y: by }, stacked })
  const latest = useRef(course)
  // A course is a new object on every canvas change; only a different one wakes the rope.
  const courseKey = JSON.stringify(course)
  const steps = useRef(0)
  const frame = useRef(0)
  const quiet = useRef(0)

  useEffect(() => {
    ends.current = { a: { x: ax, y: ay }, b: { x: bx, y: by }, stacked }
    latest.current = course
    steps.current = 0
    const current = (rope.current ??= createRope(ends.current.a, ends.current.b))
    quiet.current = 0
    if (frame.current) return

    const advance = () => {
      const { a, b, stacked } = ends.current
      const moved = stepRope(current, a, b, slackBetween(a, b, stacked), latest.current)
      steps.current++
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
      // Squeezed between cards it might never lie quite still.
      frame.current = quiet.current < 20 && steps.current < MAX_STEPS ? requestAnimationFrame(tick) : 0
    }
    frame.current = requestAnimationFrame(tick)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ax, ay, bx, by, stacked, courseKey])

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  return drawn
}
