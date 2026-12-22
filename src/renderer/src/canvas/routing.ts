import type { CanvasEdge, CanvasNode } from '@/store/nodes'
import { crosses, findDetour, sidePoint, type Rect, type Side } from './detour'
import type { Course } from './rope'

/** Room a hanging rope keeps from the cards it rests on, and from the two it joins. */
const REST = 12
const OWN_REST = 4
/** How far from its course a rope can hang. */
const REACH = 160

const rectOf = (n: CanvasNode): Rect => ({ ...n.position, width: n.width ?? 0, height: n.height ?? 0 })
const grow = ({ x, y, width, height }: Rect, by: number): Rect => ({ x: x - by, y: y - by, width: width + 2 * by, height: height + 2 * by })

/** The sides that face each other: across the wider gap between the two cards. */
function facingSides(a: Rect, b: Rect): [Side, Side] {
  const dx = b.x + b.width / 2 - (a.x + a.width / 2)
  const dy = b.y + b.height / 2 - (a.y + a.height / 2)
  const gapX = Math.abs(dx) - (a.width + b.width) / 2
  const gapY = Math.abs(dy) - (a.height + b.height) / 2
  if (gapX >= gapY) return dx >= 0 ? ['right', 'left'] : ['left', 'right']
  return dy >= 0 ? ['bottom', 'top'] : ['top', 'bottom']
}

/** Each line leaves from the sides that face each other, and goes around any card in between. */
export function routeEdges(nodes: CanvasNode[], edges: CanvasEdge[]): CanvasEdge[] {
  const rects = new Map(nodes.map((n) => [n.id, rectOf(n)]))
  return edges.map((edge) => {
    const a = rects.get(edge.source)
    const b = rects.get(edge.target)
    if (!a || !b) return edge
    const others = [...rects].filter(([id]) => id !== edge.source && id !== edge.target).map(([, r]) => r)

    const facing = facingSides(a, b)
    const [start, end] = [sidePoint(a, facing[0]), sidePoint(b, facing[1])]
    const blocked = others.some((r) => crosses(start, end, grow(r, REST)))
    const detour = blocked ? findDetour(a, b, others) : null
    const sides = detour?.sides ?? facing
    const bends = detour?.bends ?? []

    const stops = [sidePoint(a, sides[0]), ...bends, sidePoint(b, sides[1])]
    const xs = stops.map((p) => p.x)
    const ys = stops.map((p) => p.y)
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const near = (r: Rect) =>
      r.x < right + REACH && r.x + r.width > left - REACH && r.y < bottom + REACH && r.y + r.height > top - REACH
    // Level with the bends, or the rope would bump at each corner.
    const rest = detour ? detour.margin - 1 : REST
    const cards = [...[a, b].map((r) => grow(r, OWN_REST)), ...others.filter(near).map((r) => grow(r, rest))]
      // With no way around, or with cards on top of each other, the rope passes behind as a last resort.
      .filter((r) => !stops.some((p, i) => i > 0 && crosses(stops[i - 1]!, p, grow(r, -OWN_REST - 1))))
    const course: Course = { bends, cards }
    return { ...edge, sourceHandle: sides[0], targetHandle: sides[1], data: { course } }
  })
}
