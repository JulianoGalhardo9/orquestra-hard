import { describe, expect, it } from 'vitest'
import { ptyCreateSchema, ptyWriteSchema } from './ipc'

const id = '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d'
const base = { id, cols: 80, rows: 24, workspaceId: 'abc123', nodeId: 'n1', name: 'Terminal 1', launch: { adapter: 'shell' } }

describe('ipc schemas', () => {
  it('accepts a valid create request', () => {
    expect(ptyCreateSchema.parse(base)).toEqual(base)
  })

  it('rejects ids that are not uuids', () => {
    expect(ptyCreateSchema.safeParse({ ...base, id: '../etc' }).success).toBe(false)
  })

  it('rejects non-integer or zero sizes', () => {
    expect(ptyCreateSchema.safeParse({ ...base, cols: 0 }).success).toBe(false)
    expect(ptyCreateSchema.safeParse({ ...base, cols: 80.5 }).success).toBe(false)
  })

  it('rejects workspace ids that could escape the store', () => {
    expect(ptyCreateSchema.safeParse({ ...base, workspaceId: '../../etc' }).success).toBe(false)
  })

  it('rejects extra-large writes', () => {
    expect(ptyWriteSchema.safeParse({ id, data: 'x'.repeat(1_000_001) }).success).toBe(false)
  })
})
