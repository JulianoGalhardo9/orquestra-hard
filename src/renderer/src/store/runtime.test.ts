import { describe, expect, it } from 'vitest'
import { nextNeedingYou } from './runtime'

const waiting = { state: 'needs-you' as const, queued: 0 }
const idle = { state: 'idle' as const, queued: 0 }

describe('nextNeedingYou', () => {
  const ids = ['a', 'b', 'c']

  it('cycles through the waiting agents', () => {
    const agents = { a: waiting, b: idle, c: waiting }
    expect(nextNeedingYou(ids, agents, null)).toBe('a')
    expect(nextNeedingYou(ids, agents, 'a')).toBe('c')
    expect(nextNeedingYou(ids, agents, 'c')).toBe('a')
  })

  it('is null when nobody is waiting', () => {
    expect(nextNeedingYou(ids, { a: idle }, null)).toBeNull()
  })
})
