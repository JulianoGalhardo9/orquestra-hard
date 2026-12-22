import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { writeFileAtomic } from './atomic'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'orq-atomic-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('writeFileAtomic', () => {
  it('creates missing folders and replaces the file', async () => {
    const target = join(dir, 'a', 'b', 'file.json')
    await writeFileAtomic(target, 'one')
    await writeFileAtomic(target, 'two')
    expect(await readFile(target, 'utf8')).toBe('two')
  })

  it('leaves no temp files behind', async () => {
    const target = join(dir, 'file.json')
    await Promise.all([writeFileAtomic(target, 'x'), writeFileAtomic(target, 'y')])
    expect(await readdir(dir)).toEqual(['file.json'])
  })
})
