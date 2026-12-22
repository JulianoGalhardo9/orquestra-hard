/**
 * A rope as a chain of points (Verlet integration): gravity pulls them and the segments keep
 * their length. Cards simply hide it, since it is drawn behind them. It swings sideways because each point keeps its speed.
 */
export interface Point {
  x: number
  y: number
}

interface Particle extends Point {
  px: number
  py: number
}

export interface Rope {
  points: Particle[]
}

const SEGMENTS = 24
const GRAVITY = 2400
/** Share of the speed kept each step: below 1 the swing dies out. */
const DRAG = 0.985
const ITERATIONS = 16
export const STEP = 1 / 60

/** A new rope starts taut between its ends, and then falls. */
export function createRope(a: Point, b: Point): Rope {
  return {
    points: Array.from({ length: SEGMENTS + 1 }, (_, i) => {
      const x = a.x + ((b.x - a.x) * i) / SEGMENTS
      const y = a.y + ((b.y - a.y) * i) / SEGMENTS
      return { x, y, px: x, py: y }
    }),
  }
}

/** Longer than the gap in proportion to it: neighbouring cards get a short, almost straight rope. */
function lengthFor(a: Point, b: Point, slack: number): number {
  const distance = Math.hypot(b.x - a.x, b.y - a.y)
  return distance + Math.min(distance * 0.14, 120) * slack * slack
}

/**
 * How loose a rope between a bottom and a top side may be, from 0 to 1. When the cards are
 * close, a loose rope would drop behind the lower one and look detached from its dot.
 */
export function slackBetween(a: Point, b: Point, stacked: boolean): number {
  return stacked ? Math.min(1, Math.abs(b.y - a.y) / (Math.abs(b.x - a.x) + 1)) : 1
}

/** Advances one frame and returns how far the liveliest point moved. */
export function stepRope(rope: Rope, a: Point, b: Point, slack = 1): number {
  const { points } = rope
  const last = points.length - 1
  const rest = lengthFor(a, b, slack) / last
  // Full weight would stretch the tiny segments of a short rope.
  const weight = GRAVITY * Math.min(1, Math.hypot(b.x - a.x, b.y - a.y) / 200) * slack * slack
  const before = points.map(({ x, y }) => ({ x, y }))

  for (let i = 1; i < last; i++) {
    const p = points[i]!
    const vx = (p.x - p.px) * DRAG
    const vy = (p.y - p.py) * DRAG
    p.px = p.x
    p.py = p.y
    p.x += vx
    p.y += vy + weight * STEP * STEP
  }
  Object.assign(points[0]!, { x: a.x, y: a.y, px: a.x, py: a.y })
  Object.assign(points[last]!, { x: b.x, y: b.y, px: b.x, py: b.y })

  for (let n = 0; n < ITERATIONS; n++) {
    for (let i = 0; i < last; i++) {
      const p = points[i]!
      const q = points[i + 1]!
      const dx = q.x - p.x
      const dy = q.y - p.y
      const distance = Math.hypot(dx, dy) || 1
      // A rope only pulls: a slack segment is left alone.
      if (distance <= rest) continue
      const stretch = (distance - rest) / distance
      const pinnedP = i === 0
      const pinnedQ = i + 1 === last
      const shareP = pinnedP ? 0 : pinnedQ ? 1 : 0.5
      const shareQ = pinnedQ ? 0 : pinnedP ? 1 : 0.5
      p.x += dx * stretch * shareP
      p.y += dy * stretch * shareP
      q.x -= dx * stretch * shareQ
      q.y -= dy * stretch * shareQ
    }
  }

  return points.reduce((most, p, i) => Math.max(most, Math.hypot(p.x - before[i]!.x, p.y - before[i]!.y)), 0)
}

/** A smooth line through the points. */
export function ropePath({ points }: Rope): string {
  const [first, ...rest] = points
  let path = `M ${first!.x} ${first!.y}`
  for (let i = 0; i < rest.length - 1; i++) {
    const p = rest[i]!
    const q = rest[i + 1]!
    path += ` Q ${p.x} ${p.y} ${(p.x + q.x) / 2} ${(p.y + q.y) / 2}`
  }
  const end = rest[rest.length - 1]!
  return `${path} L ${end.x} ${end.y}`
}
