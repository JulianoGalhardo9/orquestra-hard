import { describe, expect, it } from 'vitest'
import type { WorkspaceNode } from '@shared/workspace'
import { freeSpot, defaultName, nameTaken, nextName, toFlowNode, toWorkspaceNode, type CanvasNode } from './nodes'

const terminal: WorkspaceNode = {
  kind: 'terminal',
  id: 't1',
  name: 'Claude 1',
  position: { x: 10, y: 20 },
  size: { width: 760, height: 480 },
  launch: { adapter: 'claude', sessionId: '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d' },
}
const note: WorkspaceNode = { kind: 'note', id: 'n1', name: 'Nota 1', position: { x: 0, y: 0 }, size: { width: 340, height: 260 } }

describe('node conversion', () => {
  it('round-trips terminals and notes', () => {
    expect(toWorkspaceNode(toFlowNode(terminal))).toEqual(terminal)
    expect(toWorkspaceNode(toFlowNode(note))).toEqual(note)
  })

  it('rounds positions and sizes left fractional by dragging', () => {
    const flow = { ...toFlowNode(note), position: { x: 10.6, y: -3.2 }, width: 300.4 } as CanvasNode
    expect(toWorkspaceNode(flow)).toMatchObject({ position: { x: 11, y: -3 }, size: { width: 300 } })
  })
})

describe('nextName', () => {
  it('takes the next free number for the prefix', () => {
    const nodes = [toFlowNode(terminal), toFlowNode({ ...note, name: 'Nota 4' })]
    expect(nextName('Claude', nodes)).toBe('Claude 2')
    expect(nextName('Nota', nodes)).toBe('Nota 5')
    expect(nextName('Terminal', nodes)).toBe('Terminal 1')
  })
})

describe('freeSpot', () => {
  const size = { width: 100, height: 100 }

  it('centres on the view when nothing is in the way', () => {
    expect(freeSpot([], size, { x: 50, y: 50 })).toEqual({ x: 0, y: 0 })
  })

  it('moves beside a node that covers the centre', () => {
    const blocker = toFlowNode({ ...note, position: { x: -200, y: -200 }, size: { width: 400, height: 400 } })
    const spot = freeSpot([blocker], size, { x: 0, y: 0 })
    const box = { ...spot, ...size }
    const intersects = box.x < 200 && box.x + 100 > -200 && box.y < 200 && box.y + 100 > -200
    expect(intersects).toBe(false)
  })
})

describe('naming a new terminal', () => {
  const nodes = [{ id: 'a', type: 'note', position: { x: 0, y: 0 }, data: { name: 'Revisão' } }] as Parameters<typeof nameTaken>[1]

  it('suggests a name by what it runs', () => {
    expect(defaultName('gemini', nodes)).toBe('Gemini 1')
    expect(defaultName('shell', nodes)).toBe('Terminal 1')
  })

  it('calls an agent by its role', () => {
    expect(defaultName('claude', nodes, 'dev')).toBe('Dev')
  })

  it('refuses a name already on the canvas, ignoring case and accents', () => {
    expect(nameTaken('revisao', nodes)).toBe(true)
    expect(nameTaken('Dev', nodes)).toBe(false)
  })
})
