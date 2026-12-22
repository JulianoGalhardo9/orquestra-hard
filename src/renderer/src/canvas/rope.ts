import { crosses, type Rect } from './detour'

/**
 * A rope as a chain of points (Verlet integration): gravity pulls them and the segments keep
 * their length. It is drawn behind the cards, and rests against the ones it is told about. It swings sideways because each point keeps its speed.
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

/** What a rope has to go around. */
export interface Course {
  /** Points it is held at, between its ends. */
  bends: Point[]
  /** Cards it may not go behind, already with the room it keeps from them. */
  cards: Rect[]
}

const FREE: Course = { bends: [], cards: [] }
/** A bent rope needs more points to follow the corners, and less slack to stay tidy. */
const BENT_SEGMENTS = 48
const BENT_SLACK = 0.4
/** Share of the way a held point travels each step, so a new course is reached with a glide. */
const GLIDE = 0.2

/** The same rope with another number of points. */
function resample(rope: Rope, segments: number): void {
  const old = rope.points
  if (old.length === segments + 1) return
  rope.points = Array.from({ length: segments + 1 }, (_, i) => {
    const at = (i / segments) * (old.length - 1)
    const k = Math.min(Math.floor(at), old.length - 2)
    const [p, q, t] = [old[k]!, old[k + 1]!, at - k]
    const mix = (key: keyof Particle) => p[key] + (q[key] - p[key]) * t
    return { x: mix('x'), y: mix('y'), px: mix('px'), py: mix('py') }
  })
}

/** Which point of the rope is held at each stop: spread by distance, at least one apart. */
function holdsFor(stops: Point[], last: number): number[] {
  const along = [0]
  for (let i = 1; i < stops.length; i++) along.push(along[i - 1]! + Math.hypot(stops[i]!.x - stops[i - 1]!.x, stops[i]!.y - stops[i - 1]!.y))
  const total = along[along.length - 1]! || 1
  const holds = along.map((d) => Math.round((d / total) * last))
  for (let i = 1; i < holds.length; i++) holds[i] = Math.max(holds[i]!, holds[i - 1]! + 1)
  holds[holds.length - 1] = last
  for (let i = holds.length - 2; i > 0; i--) holds[i] = Math.min(holds[i]!, holds[i + 1]! - 1)
  return holds
}

/** Keeps a point out of the cards. `home` is its place on the course, always outside of them. */
function pushOut(p: Particle, home: Point, cards: Rect[]): void {
  for (const card of cards) {
    const sides = [p.x - card.x, card.x + card.width - p.x, p.y - card.y, card.y + card.height - p.y]
    const depth = Math.min(...sides)
    if (depth <= 0) continue
    const out = { x: p.x, y: p.y }
    if (depth === sides[0]) out.x = card.x
    else if (depth === sides[1]) out.x = card.x + card.width
    else if (depth === sides[2]) out.y = card.y
    else out.y = card.y + card.height
    // Deep inside, or on the wrong side of the card: it goes back to the course instead.
    if (depth > 24 || crosses(out, home, card)) {
      out.x = p.x + (home.x - p.x) * GLIDE
      out.y = p.y + (home.y - p.y) * GLIDE
    }
    Object.assign(p, { x: out.x, y: out.y, px: out.x, py: out.y })
  }
}

/** Two points can sit outside a card while the line between them cuts its corner: both move until it only touches. */
function clearCorner(p: Particle, q: Particle, heldP: boolean, heldQ: boolean, cards: Rect[]): void {
  for (const card of cards) {
    if (!crosses(p, q, card)) continue
    const [dx, dy] = [q.x - p.x, q.y - p.y]
    const length = Math.hypot(dx, dy) || 1
    let off = Infinity
    for (const x of [card.x, card.x + card.width])
      for (const y of [card.y, card.y + card.height]) {
        const away = ((x - p.x) * -dy + (y - p.y) * dx) / length
        const along = ((x - p.x) * dx + (y - p.y) * dy) / length
        if (along > 0 && along < length && Math.abs(away) < Math.abs(off)) off = away
      }
    // Further than that it is a point inside the card, which `pushOut` handles.
    if (Math.abs(off) > 40) continue
    for (const [point, held] of [[p, heldP], [q, heldQ]] as const) {
      if (held) continue
      const x = point.x + (-dy / length) * off
      const y = point.y + (dx / length) * off
      Object.assign(point, { x, y, px: x, py: y })
    }
  }
}

/** Advances one frame and returns how far the liveliest point moved. */
export function stepRope(rope: Rope, a: Point, b: Point, slack = 1, { bends, cards }: Course = FREE): number {
  const bent = bends.length > 0
  if (bent || rope.points.length !== SEGMENTS + 1) resample(rope, bent ? BENT_SEGMENTS : SEGMENTS)
  const { points } = rope
  const last = points.length - 1
  const stops = [a, ...bends, b]
  const holds = holdsFor(stops, last)
  const loose = bent ? Math.min(slack, BENT_SLACK) : slack
  const spans = holds.slice(1).map((end, k) => {
    const [from, to, start] = [stops[k]!, stops[k + 1]!, holds[k]!]
    return {
      start,
      end,
      from,
      to,
      rest: lengthFor(from, to, loose) / (end - start),
      // Full weight would stretch the tiny segments of a short rope.
      weight: GRAVITY * Math.min(1, Math.hypot(to.x - from.x, to.y - from.y) / 200) * loose * loose,
    }
  })
  const before = points.map(({ x, y }) => ({ x, y }))

  for (const { start, end, weight } of spans) {
    for (let i = start + 1; i < end; i++) {
      const p = points[i]!
      const vx = (p.x - p.px) * DRAG
      const vy = (p.y - p.py) * DRAG
      p.px = p.x
      p.py = p.y
      p.x += vx
      p.y += vy + weight * STEP * STEP
    }
  }
  holds.forEach((index, k) => {
    const p = points[index]!
    const stop = stops[k]!
    const share = index === 0 || index === last ? 1 : GLIDE
    const x = p.x + (stop.x - p.x) * share
    const y = p.y + (stop.y - p.y) * share
    Object.assign(p, { x, y, px: x, py: y })
  })

  for (let n = 0; n < ITERATIONS; n++) {
    for (const { start, end, rest } of spans) {
      for (let i = start; i < end; i++) {
        const p = points[i]!
        const q = points[i + 1]!
        const dx = q.x - p.x
        const dy = q.y - p.y
        const distance = Math.hypot(dx, dy) || 1
        // A rope only pulls: a slack segment is left alone.
        if (distance <= rest) continue
        const stretch = (distance - rest) / distance
        const heldP = i === start
        const heldQ = i + 1 === end
        const shareP = heldP ? 0 : heldQ ? 1 : 0.5
        const shareQ = heldQ ? 0 : heldP ? 1 : 0.5
        p.x += dx * stretch * shareP
        p.y += dy * stretch * shareP
        q.x -= dx * stretch * shareQ
        q.y -= dy * stretch * shareQ
      }
    }
  }
  if (cards.length) {
    for (const { start, end, from, to } of spans) {
      for (let i = start + 1; i < end; i++) {
        const t = (i - start) / (end - start)
        pushOut(points[i]!, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }, cards)
      }
      for (let i = start; i < end; i++) clearCorner(points[i]!, points[i + 1]!, i === start, i + 1 === end, cards)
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
