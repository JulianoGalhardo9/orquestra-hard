import { describe, expect, it } from 'vitest'
import { isInteractiveZoom, isReadableZoom, snapViewport } from './viewport'

describe('zoom limits', () => {
  it('is interactive only at 100%', () => {
    expect([1, 1.0004, 0.9, 1.2].map(isInteractiveZoom)).toEqual([true, true, false, false])
  })

  it('is readable from half size up', () => {
    expect([0.49, 0.5, 1.4].map(isReadableZoom)).toEqual([false, true, true])
  })
})

describe('snapViewport', () => {
  it('rounds the translate at 100%', () => {
    expect(snapViewport({ x: 10.4, y: -3.6, zoom: 1.0002 })).toEqual({ x: 10, y: -4, zoom: 1 })
  })

  it('leaves other zoom levels alone', () => {
    const viewport = { x: 10.4, y: 3.6, zoom: 0.8 }
    expect(snapViewport(viewport)).toBe(viewport)
  })
})
