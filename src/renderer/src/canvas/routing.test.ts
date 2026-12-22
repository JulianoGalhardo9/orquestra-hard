import { describe, expect, it } from 'vitest'
import type { CanvasNode } from '../store/nodes'
import { routeEdges } from './routing'

const node = (id: string, x: number, y: number): CanvasNode => ({
  id,
  type: 'note',
  position: { x, y },
  width: 400,
  height: 300,
  data: { name: id },
})

describe('routeEdges', () => {
  const route = (x: number, y: number) => {
    const [edge] = routeEdges([node('a', 0, 0), node('b', x, y)], [{ id: 'e', source: 'a', target: 'b' }])
    return [edge!.sourceHandle, edge!.targetHandle]
  }

  it('uses the sides that face each other', () => {
    expect(route(600, 0)).toEqual(['right', 'left'])
    expect(route(-600, 0)).toEqual(['left', 'right'])
    expect(route(0, 400)).toEqual(['bottom', 'top'])
    expect(route(50, -400)).toEqual(['top', 'bottom'])
  })
})
