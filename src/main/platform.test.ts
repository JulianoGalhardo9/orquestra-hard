import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findExecutable } from './platform'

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
