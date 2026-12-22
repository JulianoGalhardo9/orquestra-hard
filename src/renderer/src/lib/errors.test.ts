import { describe, expect, it } from 'vitest'
import { errorMessage } from './errors'

describe('errorMessage', () => {
  it('drops the IPC prefix', () => {
    const error = new Error("Error invoking remote method 'pty:create': Error: Claude Code não encontrado.")
    expect(errorMessage(error, 'x')).toBe('Claude Code não encontrado.')
  })

  it('falls back when there is nothing to show', () => {
    expect(errorMessage(new Error(''), 'Algo falhou.')).toBe('Algo falhou.')
  })
})
