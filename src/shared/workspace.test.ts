import { describe, expect, it } from 'vitest'
import { migrateWorkspace, type Workspace } from './workspace'

const workspace: Workspace = {
  version: 2,
  id: 'abc123',
  path: '/tmp/project',
  name: 'project',
  nodes: [
    {
      kind: 'terminal',
      id: 'n1',
      name: 'Claude 1',
      position: { x: 0, y: 0 },
      size: { width: 760, height: 480 },
      launch: { adapter: 'claude', sessionId: '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d' },
    },
    { kind: 'note', id: 'n2', name: 'Nota 1', position: { x: 800, y: 0 }, size: { width: 320, height: 240 } },
  ],
  edges: [{ id: 'e1', source: 'n1', target: 'n2' }],
  viewport: { x: 0, y: 0, zoom: 1 },
  updatedAt: '2026-12-21T12:00:00.000Z',
}

describe('migrateWorkspace', () => {
  it('accepts the current version as is', () => {
    expect(migrateWorkspace(structuredClone(workspace))).toEqual(workspace)
  })

  it('brings a version 1 canvas up with no connections', () => {
    const old = { ...structuredClone(workspace), version: 1, edges: undefined }
    expect(migrateWorkspace(old)).toEqual({ ...workspace, edges: [] })
  })

  it('refuses unknown or missing versions', () => {
    expect(() => migrateWorkspace({ ...workspace, version: 99 })).toThrow(/não suportada/)
    expect(() => migrateWorkspace({ ...workspace, version: undefined })).toThrow(/não suportada/)
    expect(() => migrateWorkspace(null)).toThrow(/não suportada/)
  })

  it('refuses node ids that could escape the notes folder', () => {
    const bad = structuredClone(workspace)
    bad.nodes[1]!.id = '../evil'
    expect(() => migrateWorkspace(bad)).toThrow()
  })

  it('refuses a claude terminal without a valid session id', () => {
    const bad = structuredClone(workspace) as unknown as { nodes: { launch?: unknown }[] }
    bad.nodes[0]!.launch = { adapter: 'claude', sessionId: 'nope' }
    expect(() => migrateWorkspace(bad)).toThrow()
  })
})
