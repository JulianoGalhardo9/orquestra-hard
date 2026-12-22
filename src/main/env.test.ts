import { describe, expect, it } from 'vitest'
import { extractPath } from './env'

describe('extractPath', () => {
  it('reads the value between markers, ignoring rc noise', () => {
    expect(extractPath('Welcome!\n__ORQ_PATH__/opt/homebrew/bin:/usr/bin__ORQ_PATH__\nbye')).toBe(
      '/opt/homebrew/bin:/usr/bin',
    )
  })

  it('returns null without markers or with an empty value', () => {
    expect(extractPath('nothing here')).toBeNull()
    expect(extractPath('__ORQ_PATH____ORQ_PATH__')).toBeNull()
  })
})
