import { describe, expect, it } from 'vitest'
import { snapViewport, terminalMode } from './viewport'

describe('terminalMode', () => {
  it('is interactive only at 100%', () => {
    expect(terminalMode(1)).toBe('interactive')
    expect(terminalMode(1.0004)).toBe('interactive')
    expect(terminalMode(0.9)).toBe('preview')
    expect(terminalMode(1.2)).toBe('preview')
  })

  it('switches to summary when zoomed far out', () => {
    expect(terminalMode(0.49)).toBe('summary')
    expect(terminalMode(0.5)).toBe('preview')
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
