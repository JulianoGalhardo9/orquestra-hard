import { describe, expect, it } from 'vitest'
import type { CanvasNode } from '../store/nodes'
import { crosses, findDetour, sidePoint, type Rect, type Side } from './detour'
import { createRope, slackBetween, stepRope, type Course, type Rope } from './rope'
import { routeEdges } from './routing'

const card = (x: number, y: number, width = 800, height = 500): Rect => ({ x, y, width, height })

/** Settles the line between the first two cards; the others are in its surroundings. */
function hang(cards: Rect[], rope?: Rope) {
  const nodes = cards.map((r, i): CanvasNode => ({ id: `n${i}`, type: 'note', position: { x: r.x, y: r.y }, width: r.width, height: r.height, data: { name: `n${i}` } }))
  const [edge] = routeEdges(nodes, [{ id: 'e', source: 'n0', target: 'n1' }])
  // React Flow ties the line to the outer edge of the dot, 6px from the card.
  const a = sidePoint(cards[0]!, edge!.sourceHandle as Side, 6)
  const b = sidePoint(cards[1]!, edge!.targetHandle as Side, 6)
  const { course } = edge!.data as { course: Course }
  const used = rope ?? createRope(a, b)
  const stacked = ['top', 'bottom'].includes(edge!.sourceHandle!)
  for (let i = 0; i < 600; i++) stepRope(used, a, b, slackBetween(a, b, stacked), course)
  const behind = used.points.filter((p, i) => i > 0 && cards.some((r) => crosses(used.points[i - 1]!, p, r))).length
  return { rope: used, behind, course }
}

describe('ropes around cards', () => {
  it('goes straight when nothing is in the way', () => {
    expect(hang([card(0, 0), card(1200, 0)]).course.bends).toEqual([])
  })

  it.each([
    ['a row', [card(0, 0), card(2000, 0), card(1000, 0)]],
    ['a tight row', [card(0, 0), card(1648, 0), card(824, 0)]],
    ['a column', [card(0, 0), card(0, 1300), card(0, 650)]],
    ['two in the middle', [card(0, 0), card(3000, 200), card(1000, -100), card(2000, 100)]],
    ['a diagonal', [card(0, 0), card(2200, 1400), card(1050, 650)]],
    ['a card just below the line', [card(0, 0), card(2400, 0), card(1200, 290)]],
  ])('never hides behind a card: %s', (_, cards) => {
    const { behind } = hang(cards)
    expect(behind).toBe(0)
  })

  it('lets go of a card that moves away, and avoids one that comes back', () => {
    const [a, b] = [card(0, 0), card(2000, 0)]
    const { rope } = hang([a, b, card(1000, 0)])
    expect(hang([a, b, card(1000, 2000)], rope)).toMatchObject({ behind: 0, course: { bends: [] } })
    expect(hang([a, b, card(1000, -60)], rope).behind).toBe(0)
  })

  it('finds its way in scattered layouts', () => {
    // A fixed sequence, so a failure can be repeated.
    let seed = 7
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    let hidden = 0
    let routes = 0
    for (let n = 0; n < 60; n++) {
      const cards: Rect[] = []
      for (let tries = 0; cards.length < 7 && tries < 200; tries++) {
        const next = card(random() * 4000, random() * 2600, 300 + random() * 500, 200 + random() * 350)
        const apart = (r: Rect) => next.x > r.x + r.width + 40 || r.x > next.x + next.width + 40 || next.y > r.y + r.height + 40 || r.y > next.y + next.height + 40
        if (cards.every(apart)) cards.push(next)
      }
      const { behind, course } = hang(cards)
      if (behind) hidden++
      if (course.bends.length) routes++
    }
    expect(routes).toBeGreaterThan(10)
    expect(hidden).toBe(0)
  })

  it('gives up when one end is covered', () => {
    expect(findDetour(card(0, 0, 200, 200), card(2000, 0), [card(-300, -300, 800, 800)])).toBeNull()
  })
})
