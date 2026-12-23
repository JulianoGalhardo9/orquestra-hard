import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { WorkspaceStore, workspaceIdFor } from './workspaces'

let root: string
let project: string
let store: WorkspaceStore

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'orq-home-'))
  project = join(root, 'my-project')
  await mkdir(project)
  store = new WorkspaceStore(join(root, 'home'))
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('WorkspaceStore', () => {
  it('creates a workspace for a folder once and reopens the same one', async () => {
    const first = await store.openFolder(project)
    expect(first.name).toBe('my-project')
    expect(first.id).toBe(workspaceIdFor(project))
    const again = await store.openFolder(project)
    expect(again).toEqual(first)
    expect(await store.list()).toHaveLength(1)
  })

  it('saves outside the project folder', async () => {
    const ws = await store.openFolder(project)
    const saved = await readFile(join(root, 'home', 'workspaces', ws.id, 'workspace.json'), 'utf8')
    expect(JSON.parse(saved).version).toBe(2)
  })

  it('keeps notes of live nodes and deletes the others', async () => {
    const ws = await store.openFolder(project)
    const note = { kind: 'note' as const, name: 'Nota', position: { x: 0, y: 0 }, size: { width: 300, height: 200 } }
    await store.save({ ...ws, nodes: [{ ...note, id: 'a' }, { ...note, id: 'b' }] })
    await store.writeNote(ws.id, 'a', '# A')
    await store.writeNote(ws.id, 'b', '# B')
    await store.save({ ...ws, nodes: [{ ...note, id: 'a' }] })
    expect(await store.readNote(ws.id, 'a')).toBe('# A')
    expect(await store.readNote(ws.id, 'b')).toBe('')
  })

  it('refuses to open a file as a project', async () => {
    await expect(store.openFolder(join(project, 'missing'))).rejects.toThrow()
  })

  it('never lets the file on disk point a folder somewhere else', async () => {
    const ws = await store.openFolder(project)
    const file = join(root, 'home', 'workspaces', ws.id, 'workspace.json')
    await writeFile(file, JSON.stringify({ ...ws, id: 'other', path: join(root, 'elsewhere') }))
    expect(await store.openFolder(project)).toMatchObject({ id: ws.id, path: project })
  })
})
