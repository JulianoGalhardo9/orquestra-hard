import { describe, expect, it } from 'vitest'
import { cleanName, revealHidden } from './text'

describe('cleanName', () => {
  it('keeps ordinary names, accents and emoji', () => {
    for (const name of ['Líder', 'Dev 2', 'João & Bia', '👩‍💻 Front']) expect(cleanName(name)).toBe(name)
  })

  it('leaves no way to send keys, add lines or look like an option', () => {
    expect(cleanName('x\x1b[201~\rrm')).toBe('x [201~ rm')
    expect(cleanName('--dangerously-skip-permissions')).toBe('dangerously-skip-permissions')
    expect(cleanName('\u202e\u200b\n')).toBe('Sem nome')
  })
})

describe('revealHidden', () => {
  it('shows what would trick the reader and leaves the rest alone', () => {
    expect(revealHidden('a\u202eb\x1b[2K')).toBe('a‹U+202E›b‹U+001B›[2K')
    expect(revealHidden('a\rb')).toBe('a‹U+000D›b')
    expect(revealHidden('\tação 👩‍💻\r\nfim')).toBe('\tação 👩‍💻\r\nfim')
  })
})
