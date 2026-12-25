import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join, relative } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { defaultShell, defaultShellArgs, findExecutable, runnable, systemTool } from './platform'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'orq-path-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe.skipIf(process.platform === 'win32')('findExecutable', () => {
  it('finds an executable on the PATH and ignores missing ones', async () => {
    const bin = join(dir, 'tool')
    await writeFile(bin, '#!/bin/sh\n')
    await chmod(bin, 0o755)
    const env = { PATH: ['/nonexistent', dir].join(delimiter) }
    expect(await findExecutable('tool', env)).toBe(bin)
    expect(await findExecutable('missing', env)).toBeNull()
  })

  it('skips files that are not executable', async () => {
    await writeFile(join(dir, 'plain'), '')
    expect(await findExecutable('plain', { PATH: dir })).toBeNull()
  })
})

describe('findExecutable on every system', () => {
  it('skips relative PATH entries, which would point inside the project', async () => {
    const name = process.platform === 'win32' ? 'tool.exe' : 'tool'
    await writeFile(join(dir, name), '', { mode: 0o755 })
    const env = { PATHEXT: '.EXE' }
    expect(await findExecutable('tool', { ...env, PATH: dir })).toBe(join(dir, name))
    const here = relative(process.cwd(), dir)
    // Another drive has no relative path.
    if (here !== dir) expect(await findExecutable('tool', { ...env, PATH: here })).toBeNull()
  })
})

describe.runIf(process.platform === 'win32')('Windows tools', () => {
  it('are named by full path and exist', async () => {
    const { existsSync } = await import('node:fs')
    for (const file of [defaultShell(), systemTool('taskkill.exe'), runnable('C:/x/codex.cmd').file]) {
      expect(file).toMatch(/^[A-Z]:\\/i)
      expect(existsSync(file)).toBe(true)
    }
  })
})

describe('defaultShellArgs', () => {
  it('starts a login shell only on macOS, where the profile keeps the PATH it was given', () => {
    expect(defaultShellArgs('darwin')).toEqual(['-l'])
    expect(defaultShellArgs('linux')).toEqual([])
    expect(defaultShellArgs('win32')).toEqual(['-NoLogo'])
  })
})
