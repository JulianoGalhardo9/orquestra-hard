import { z } from 'zod'
import type { AgentStatus, SpawnRequest, Transit } from './agents'
import { ROLE_IDS } from './roles'
import { launchSchema, noteBodySchema, noteIdSchema, nodeNameSchema, type Adapter, type Launch, type Workspace, type WorkspaceSummary } from './workspace'

export { IPC } from './channels'

const ptyId = z.uuid()
const cells = z.number().int().min(1).max(1000)
const workspaceId = noteIdSchema

export const ptyCreateSchema = z.object({
  id: ptyId,
  cols: cells,
  rows: cells,
  workspaceId,
  nodeId: noteIdSchema,
  role: z.enum(ROLE_IDS).optional(),
  name: nodeNameSchema,
  launch: launchSchema,
  isolated: z.boolean().optional(),
})
export const ptyWriteSchema = z.object({ id: ptyId, data: z.string().max(1_000_000) })
export const ptyResizeSchema = z.object({ id: ptyId, cols: cells, rows: cells })
export const ptyKillSchema = z.object({ id: ptyId })

export const busPauseSchema = z.object({ paused: z.boolean() })
/** `nodeId` is the agent the user approved, already on the canvas; null refuses. */
export const spawnDecideSchema = z.object({ id: noteIdSchema, nodeId: noteIdSchema.nullable() })
export const filesListSchema = z.object({ workspaceId, path: z.string().max(4096) })
export const worktreeSchema = z.object({ workspaceId, nodeId: noteIdSchema })
/** `tree` is the git tree the user looked at; empty when the copy never existed. */
export const worktreeActionSchema = worktreeSchema.extend({ tree: z.string().regex(/^([0-9a-f]{40,64})?$/) })
export const workspaceOpenSchema = z.object({ id: workspaceId })
export const noteReadSchema = z.object({ workspaceId, noteId: noteIdSchema })
export const noteWriteSchema = z.object({ workspaceId, noteId: noteIdSchema, body: noteBodySchema })

export type PtyCreate = z.infer<typeof ptyCreateSchema>
export type PtyWrite = z.infer<typeof ptyWriteSchema>
export type PtyResize = z.infer<typeof ptyResizeSchema>

export interface PtyCreated {
  pid: number
  /** What runs in it, for the node header ("zsh", "claude"). */
  label: string
  /** Set on Windows only. */
  windowsBuild?: number
}
export interface PtyData {
  id: string
  data: string
}
export interface PtyExit {
  id: string
  exitCode: number
}

export interface FileEntry {
  name: string
  folder: boolean
}

export interface ChangedFile {
  path: string
  status: 'added' | 'modified' | 'deleted'
  added: number
  deleted: number
}

/** What an isolated agent changed and the project does not have yet. */
export interface WorktreeChanges {
  tree: string
  files: ChangedFile[]
  diff: string
  /** The diff was too long to show whole. */
  truncated: boolean
}
export type WorktreeAction = z.infer<typeof worktreeActionSchema>

/** The API the preload exposes as `window.orq`. */
export interface OrqApi {
  platform: 'darwin' | 'win32' | 'linux'
  pty: {
    create(input: PtyCreate): Promise<PtyCreated>
    write(input: PtyWrite): void
    resize(input: PtyResize): void
    kill(id: string): void
    onData(listener: (event: PtyData) => void): () => void
    onExit(listener: (event: PtyExit) => void): () => void
  }
  workspace: {
    list(): Promise<WorkspaceSummary[]>
    /** Asks for a folder with the system dialog; null when cancelled. */
    pick(): Promise<Workspace | null>
    open(id: string): Promise<Workspace>
    save(workspace: Workspace): Promise<void>
    /** A folder passed on the command line, opened at launch. */
    initial(): Promise<Workspace | null>
  }
  note: {
    read(workspaceId: string, noteId: string): Promise<string>
    write(workspaceId: string, noteId: string, body: string): Promise<void>
    /** An agent wrote the note. */
    onChanged(listener: (event: { noteId: string }) => void): () => void
  }
  files: {
    /** Lists one folder; `path` is relative to the project, with `/`. */
    list(workspaceId: string, path: string): Promise<FileEntry[]>
  }
  /** Copies of the project where isolated agents work. */
  worktree: {
    supported(workspaceId: string): Promise<boolean>
    changes(workspaceId: string, nodeId: string): Promise<WorktreeChanges>
    /** Applies the changes to the project's files, without committing. */
    bring(input: WorktreeAction): Promise<void>
    discard(input: WorktreeAction): Promise<void>
    /** Closes the agent and deletes its copy. */
    remove(input: WorktreeAction): Promise<void>
  }
  agents: {
    /** Which terminal kinds can be started on this computer. */
    installed(): Promise<Adapter[]>
  }
  bus: {
    /** Holds every delivery until resumed. */
    pause(paused: boolean): void
    onStatus(listener: (status: AgentStatus) => void): () => void
    /** Every request waiting for the user, sent whole on each change. */
    onSpawnRequests(listener: (requests: SpawnRequest[]) => void): () => void
    decideSpawn(id: string, nodeId: string | null): void
    onTransit(listener: (transit: Transit) => void): () => void
  }
}

export type { Launch }
