import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { listFolder } from './files'

let root: string
let project: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'orq-files-'))
  project = join(root, 'project')
  await mkdir(join(project, 'src'), { recursive: true })
  await mkdir(join(project, '.git'))
  await mkdir(join(root, 'project-secret'))
  await writeFile(join(project, 'a.txt'), '')
  await writeFile(join(project, 'src', 'main.ts'), '')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('listFolder', () => {
  it('lists folders first and hides .git', async () => {
    expect(await listFolder(project, '')).toEqual([
      { name: 'src', folder: true },
      { name: 'a.txt', folder: false },
    ])
    expect(await listFolder(project, 'src')).toEqual([{ name: 'main.ts', folder: false }])
  })

  it('refuses to leave the project', async () => {
    await expect(listFolder(project, '..')).rejects.toThrow(/fora do projeto/)
    await expect(listFolder(project, '../project-secret')).rejects.toThrow(/fora do projeto/)
  })
})
