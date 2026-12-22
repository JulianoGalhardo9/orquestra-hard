import { beforeEach, describe, expect, it, vi } from 'vitest'

const proc = vi.hoisted(() => ({
  pid: 999_999_999,
  kill: vi.fn(),
  write: vi.fn(),
  resize: vi.fn(),
  onData: vi.fn(),
  onExit: vi.fn(),
}))
vi.mock('node-pty', () => ({ spawn: () => proc }))
vi.mock('../platform', () => ({
  hangUpTree: (_pid: number, close: () => void) => close(),
  forceKillTree: vi.fn(),
  windowsBuild: () => undefined,
}))

import { PtyManager } from './manager'

describe('PtyManager', () => {
  beforeEach(() => vi.clearAllMocks())

  // Closing a ConPTY twice corrupts the heap and crashes the app.
  it('closes a terminal once, however many times it is asked to', async () => {
    const ptys = new PtyManager({ data: () => {}, exit: () => {} })
    ptys.create('a', { cols: 80, rows: 24 }, '.', { file: 'x', args: [], label: 'x' })
    const exit = proc.onExit.mock.calls[0]![0] as (e: { exitCode: number }) => void

    const closing = [ptys.kill('a'), ptys.killAll(), ptys.killAll()]
    ptys.resize('a', 100, 30)
    ptys.write('a', 'x')
    exit({ exitCode: 0 })
    await Promise.all(closing)

    expect(proc.kill).toHaveBeenCalledTimes(1)
    expect(proc.resize).not.toHaveBeenCalled()
    expect(proc.write).not.toHaveBeenCalled()
  })
})
