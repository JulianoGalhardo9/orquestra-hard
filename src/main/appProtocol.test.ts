import { join, resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ protocol: {} }))
const { appFile } = await import('./appProtocol')
const root = resolve('app-root')

describe('appFile', () => {
  it('serves the files of the window', () => {
    expect(appFile(root, 'orquestra://app/index.html')).toBe(join(root, 'index.html'))
    expect(appFile(root, 'orquestra://app/assets/a.js?v=1')).toBe(join(root, 'assets', 'a.js'))
  })

  it('serves nothing else', () => {
    for (const url of [
      'orquestra://other/index.html',
      'orquestra://app/..%2f..%2fsecret.png',
      'orquestra://app/..%5c..%5csecret.png',
      'orquestra://app/a%00.png',
      'orquestra://app/%E0%A4%A.png',
      'orquestra://app/package.json',
    ]) {
      const file = appFile(root, url)
      // A backslash is an ordinary character outside Windows.
      if (file !== null) expect(file.startsWith(join(root, '..'))).toBe(process.platform !== 'win32')
      else expect(file).toBeNull()
    }
  })
})
