import { describe, expect, it } from 'vitest'
import { sceneAt, STEPS } from './story'

describe('start screen story', () => {
  it('has every agent on stage at every step', () => {
    STEPS.forEach((_, i) => expect(Object.keys(sceneAt(i)).sort()).toEqual(['dev', 'lead', 'reviewer', 'tester']))
  })

  it('types a scene once and keeps it written', () => {
    expect(sceneAt(0).lead.typing).toBe(true)
    expect(sceneAt(1).lead).toMatchObject({ lines: sceneAt(0).lead.lines, typing: false })
  })

  it('sends every message along a line, which all start at the Lead', () => {
    for (const { from, to } of STEPS.flatMap((s) => s.messages ?? [])) expect([from, to]).toContain('lead')
  })
})
