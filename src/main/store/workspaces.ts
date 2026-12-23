import { createHash } from 'node:crypto'
import { appendFile, mkdir, readdir, readFile, rm, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import {
  WORKSPACE_VERSION,
  migrateWorkspace,
  workspaceSchema,
  type Workspace,
  type WorkspaceSummary,
} from '@shared/workspace'
import { writeFileAtomic } from './atomic'

/** Root of everything the app stores. `ORQ_HOME` points it elsewhere, e.g. in tests. */
export function orqHome(): string {
  return process.env.ORQ_HOME || join(homedir(), '.orquestra')
}

/** One workspace per folder: the id is a hash of the absolute path. */
export function workspaceIdFor(path: string): string {
  return createHash('sha256').update(resolve(path)).digest('hex').slice(0, 16)
}

async function readJson(path: string): Promise<unknown> {
  return JSON.parse(await readFile(path, 'utf8'))
}

/**
 * Reads and writes workspaces under `~/.orquestra/workspaces/<id>/`.
 * Nothing is ever written inside the user's project folder.
 */
export class WorkspaceStore {
  /** Writes per workspace run one after another, so an older save never lands last. */
  private queues = new Map<string, Promise<void>>()

  constructor(private readonly root = orqHome()) {}

  private dir(id: string): string {
    return join(this.root, 'workspaces', id)
  }

  private file(id: string): string {
    return join(this.dir(id), 'workspace.json')
  }

  private noteFile(id: string, noteId: string): string {
    return join(this.dir(id), 'notes', `${noteId}.md`)
  }

  private enqueue(id: string, task: () => Promise<void>): Promise<void> {
    const next = (this.queues.get(id) ?? Promise.resolve()).then(task, task)
    this.queues.set(id, next.catch(() => {}))
    return next
  }

  async list(): Promise<WorkspaceSummary[]> {
    // A project just left may still be saving.
    await Promise.all(this.queues.values())
    const base = join(this.root, 'workspaces')
    const ids = await readdir(base).catch(() => [] as string[])
    const found = await Promise.all(
      ids.map(async (id) => {
        try {
          const { name, path, updatedAt, nodes, edges } = migrateWorkspace(await readJson(this.file(id)))
          return { id, name, path, updatedAt, nodes, edges }
        } catch {
          return null
        }
      }),
    )
    return found
      .filter((w): w is WorkspaceSummary => w !== null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }

  /** Opens the workspace of a folder, creating an empty one the first time. */
  async openFolder(folder: string): Promise<Workspace> {
    const path = resolve(folder)
    if (!(await stat(path)).isDirectory()) throw new Error('Não é uma pasta.')
    const id = workspaceIdFor(path)
    const existing = await this.get(id).catch(() => null)
    // The folder decides who the workspace is, never what the file on disk says.
    if (existing) return { ...existing, id, path }
    const workspace: Workspace = {
      version: WORKSPACE_VERSION,
      id,
      path,
      name: basename(path) || path,
      nodes: [],
      edges: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      updatedAt: new Date().toISOString(),
    }
    await this.save(workspace)
    return workspace
  }

  async get(id: string): Promise<Workspace> {
    return migrateWorkspace(await readJson(this.file(id)))
  }

  /** Saves the layout and deletes the notes of nodes that are gone. */
  save(workspace: Workspace): Promise<void> {
    const valid = workspaceSchema.parse(workspace)
    return this.enqueue(valid.id, async () => {
      await writeFileAtomic(this.file(valid.id), `${JSON.stringify(valid, null, 2)}\n`)
      const keep = new Set(valid.nodes.filter((n) => n.kind === 'note').map((n) => `${n.id}.md`))
      const notes = await readdir(join(this.dir(valid.id), 'notes')).catch(() => [] as string[])
      await Promise.all(
        notes.filter((f) => f.endsWith('.md') && !keep.has(f)).map((f) => rm(join(this.dir(valid.id), 'notes', f))),
      )
    })
  }

  /** Appends one event to the message history of a workspace. */
  logMessage(id: string, entry: object): Promise<void> {
    return this.enqueue(id, async () => {
      await mkdir(this.dir(id), { recursive: true })
      await appendFile(join(this.dir(id), 'messages.jsonl'), `${JSON.stringify(entry)}\n`, { mode: 0o600 })
    })
  }

  async readNote(id: string, noteId: string): Promise<string> {
    return readFile(this.noteFile(id, noteId), 'utf8').catch(() => '')
  }

  writeNote(id: string, noteId: string, body: string): Promise<void> {
    return this.enqueue(id, () => writeFileAtomic(this.noteFile(id, noteId), body))
  }
}
