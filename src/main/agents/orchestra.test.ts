import { describe, expect, it } from 'vitest'
import { hookSettings } from './orchestra'

const events = (version: string | null) => Object.keys((hookSettings(version) as { hooks: object }).hooks)

describe('hookSettings', () => {
  it('leaves out events an older Claude Code does not know', () => {
    expect(events('2.1.308')).not.toContain('Interrupt')
    expect(events('2.1.308')).toContain('Stop')
  })

  it('adds them once the installed version has them', () => {
    expect(events('2.1.335')).toContain('Interrupt')
    expect(events('3.0.0')).toContain('Interrupt')
  })

  it('plays safe when the version is unknown', () => {
    expect(events(null)).not.toContain('Interrupt')
  })
})
