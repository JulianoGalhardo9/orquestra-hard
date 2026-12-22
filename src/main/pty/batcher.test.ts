import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OutputBatcher } from './batcher'

describe('OutputBatcher', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('joins chunks pushed within one interval', () => {
    const flush = vi.fn()
    const batcher = new OutputBatcher(flush, 8)
    batcher.push('a')
    batcher.push('b')
    expect(flush).not.toHaveBeenCalled()
    vi.advanceTimersByTime(8)
    expect(flush).toHaveBeenCalledExactlyOnceWith('ab')
  })

  it('flushes right away past the size limit', () => {
    const flush = vi.fn()
    const batcher = new OutputBatcher(flush, 8, 4)
    batcher.push('abcd')
    expect(flush).toHaveBeenCalledExactlyOnceWith('abcd')
  })

  it('does nothing when drained empty', () => {
    const flush = vi.fn()
    new OutputBatcher(flush).drain()
    expect(flush).not.toHaveBeenCalled()
  })
})
