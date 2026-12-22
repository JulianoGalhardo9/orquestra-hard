import type { Point } from './rope'

export interface Rect extends Point {
  width: number
  height: number
}

export type Side = 'left' | 'right' | 'top' | 'bottom'

/** Room kept around the cards. The smaller ones are for cards that sit close together. */
const MARGINS = [28, 16, 8]

const SIDES: Side[] = ['right', 'left', 'bottom', 'top']
const OUT: Record<Side, Point> = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 } }

export function sidePoint({ x, y, width, height }: Rect, side: Side, away = 0): Point {
  return {
    x: x + (width / 2) * (1 + OUT[side].x) + OUT[side].x * away,
    y: y + (height / 2) * (1 + OUT[side].y) + OUT[side].y * away,
  }
}

const grow = ({ x, y, width, height }: Rect, by: number): Rect => ({ x: x - by, y: y - by, width: width + 2 * by, height: height + 2 * by })

/** Whether the straight line goes through the inside of the card; touching its border is fine. */
export function crosses(p: Point, q: Point, rect: Rect): boolean {
  const { x, y, width, height } = grow(rect, -0.01)
  let from = 0
  let to = 1
  for (const [start, delta, min, max] of [
    [p.x, q.x - p.x, x, x + width],
    [p.y, q.y - p.y, y, y + height],
  ] as const) {
    if (Math.abs(delta) < 1e-9) {
      if (start <= min || start >= max) return false
      continue
    }
    const [t1, t2] = [(min - start) / delta, (max - start) / delta]
    from = Math.max(from, Math.min(t1, t2))
    to = Math.min(to, Math.max(t1, t2))
    if (from >= to) return false
  }
  return true
}

export interface Detour {
  sides: [Side, Side]
  /** Where the line turns, between its two ends. */
  bends: Point[]
  margin: number
}

const distance = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y)

/** Shortest way from any side of `a` to any side of `b` that stays outside the given cards. */
function shortest(a: Rect, b: Rect, cards: Rect[], margin: number): Detour | null {
  const walls = cards.map((r) => grow(r, margin))
  const free = (p: Point, q: Point) => !walls.some((w) => crosses(p, q, w))
  const inside = (p: Point) =>
    walls.some((w) => p.x > w.x + 0.01 && p.x < w.x + w.width - 0.01 && p.y > w.y + 0.01 && p.y < w.y + w.height - 0.01)

  interface Stop {
    at: Point
    cost: number
    from: Stop | null
    start?: Side
    end?: Side
  }
  const stops: Stop[] = [
    ...SIDES.map((side) => ({ at: sidePoint(a, side, margin), cost: margin, from: null, start: side })),
    ...SIDES.map((side) => ({ at: sidePoint(b, side, margin), cost: Infinity, from: null, end: side })),
    ...walls.flatMap(({ x, y, width, height }) =>
      [[x, y], [x + width, y], [x, y + height], [x + width, y + height]].map(([cx, cy]) => ({ at: { x: cx!, y: cy! }, cost: Infinity, from: null })),
    ),
  ].filter((stop) => !inside(stop.at))

  const open = new Set(stops)
  while (open.size) {
    let near: Stop | null = null
    for (const stop of open) if (!near || stop.cost < near.cost) near = stop
    if (!near || near.cost === Infinity) return null
    open.delete(near)
    if (near.end) {
      const path: Stop[] = []
      for (let stop: Stop | null = near; stop; stop = stop.from) path.unshift(stop)
      return { sides: [path[0]!.start!, near.end], bends: path.map((s) => s.at), margin }
    }
    for (const stop of open) {
      const cost = near.cost + distance(near.at, stop.at)
      if (cost < stop.cost && free(near.at, stop.at)) Object.assign(stop, { cost, from: near })
    }
  }
  return null
}

/**
 * A way around the cards between `a` and `b`; null when there is none, e.g. a card fully covered.
 * Only cards that turn out to be in the way are looked at, so big canvases stay fast.
 */
export function findDetour(a: Rect, b: Rect, others: Rect[]): Detour | null {
  for (const margin of MARGINS) {
    const cards = [a, b]
    for (let round = 0; round < 12; round++) {
      const found = shortest(a, b, cards, margin)
      if (!found) break
      const { sides, bends } = found
      const hit = others.filter(
        (r) => !cards.includes(r) && bends.some((p, i) => i > 0 && crosses(bends[i - 1]!, p, grow(r, margin))),
      )
      if (hit.length) {
        cards.push(...hit)
        continue
      }
      // The step straight out of each end goes when the line can leave at an angle.
      const [start, end] = [sidePoint(a, sides[0]), sidePoint(b, sides[1])]
      const clear = (p: Point, q: Point) =>
        ![a, b].some((r) => crosses(p, q, grow(r, -1))) && !others.some((r) => crosses(p, q, grow(r, margin - 1)))
      if (bends.length > 1 && clear(start, bends[1]!)) bends.shift()
      if (bends.length > 1 && clear(bends[bends.length - 2]!, end)) bends.pop()
      return found
    }
  }
  return null
}
