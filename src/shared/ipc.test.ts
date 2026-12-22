import { describe, expect, it } from 'vitest'
import { ptyCreateSchema, ptyWriteSchema } from './ipc'

const id = '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d'

describe('ipc schemas', () => {
  it('accepts a valid create request', () => {
    expect(ptyCreateSchema.parse({ id, cols: 80, rows: 24 })).toEqual({ id, cols: 80, rows: 24 })
  })

  it('rejects ids that are not uuids', () => {
    expect(ptyCreateSchema.safeParse({ id: '../etc', cols: 80, rows: 24 }).success).toBe(false)
  })

  it('rejects non-integer or zero sizes', () => {
    expect(ptyCreateSchema.safeParse({ id, cols: 0, rows: 24 }).success).toBe(false)
    expect(ptyCreateSchema.safeParse({ id, cols: 80.5, rows: 24 }).success).toBe(false)
  })

  it('rejects extra-large writes', () => {
    expect(ptyWriteSchema.safeParse({ id, data: 'x'.repeat(1_000_001) }).success).toBe(false)
  })
})
