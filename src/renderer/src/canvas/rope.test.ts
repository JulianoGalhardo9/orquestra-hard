import { describe, expect, it } from 'vitest'
import { createRope, ropePath, slackBetween, stepRope, type Point, type Rope } from './rope'

function settle(rope: Rope, a: Point, b: Point) {
  for (let i = 0; i < 600; i++) stepRope(rope, a, b)
}

const a = { x: 0, y: 0 }
const b = { x: 400, y: 0 }

describe('rope', () => {
  it('falls, stays tied at both ends and comes to rest', () => {
    const rope = createRope(a, b)
    settle(rope, a, b)
    expect(rope.points[12]!.y).toBeGreaterThan(40)
    expect(rope.points[0]).toMatchObject(a)
    expect(rope.points.at(-1)).toMatchObject(b)
    expect(stepRope(rope, a, b)).toBeLessThan(0.1)
  })

  it('rests almost straight between neighbouring cards', () => {
    const near = { x: 24, y: 0 }
    const rope = createRope(a, near)
    settle(rope, a, near)
    expect(rope.points[12]!.y).toBeLessThan(10)
    expect(stepRope(rope, a, near)).toBeLessThan(0.08)
  })

  it('stays in the gap between two cards that are almost touching', () => {
    const below = { x: -200, y: 24 }
    const rope = createRope(a, below)
    for (let i = 0; i < 600; i++) {
      stepRope(rope, a, below, slackBetween(a, below, true))
      for (const p of rope.points) expect(p.y).toBeLessThan(28)
    }
  })

  it('swings sideways when an end moves, then settles under the new place', () => {
    const top = { x: 0, y: 0 }
    const rope = createRope(top, { x: 0, y: 300 })
    settle(rope, top, { x: 0, y: 300 })
    const moved = { x: 200, y: 0 }
    let farthest = 0
    for (let i = 0; i < 90; i++) {
      stepRope(rope, moved, { x: 200, y: 300 })
      farthest = Math.max(farthest, rope.points[12]!.x)
    }
    expect(farthest).toBeGreaterThan(200)
  })

  it('draws from one end to the other', () => {
    expect(ropePath(createRope(a, b))).toMatch(/^M 0 0 Q .* L 400 0$/)
  })
})
